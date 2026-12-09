"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db/client";
import { actionError, failValidation } from "@/lib/action-utils";
import { insertStoredAssetInTx } from "@/lib/assets/storage";
import { prepareStoredImage } from "@/lib/assets/image";
import { writeAuditInTx } from "@/lib/audit/write";
import { isPasswordPolicySatisfied, PASSWORD_POLICY_MESSAGE } from "@/lib/config/auth-config";
import { ErrorCode } from "@/lib/errors";
import { MaintenanceRequestError, submitMaintenanceRequest } from "@/lib/maintenance/protocol";
import { encryptSecret, isConfigMasterKeyAvailable } from "@/lib/settings/crypto";
import {
  completeInstanceSetupInTx,
  INSTANCE_SETTINGS_ID,
  isServiceGroupManagedByEnv,
  readInstanceSettings,
  updateInstanceSettings,
} from "@/lib/settings/service";
import { runExternalServiceTest } from "@/lib/settings/service-test";
import { assertPublicSmtpHost } from "@/lib/settings/endpoint-guard";
import { requireSetupAdmin } from "@/lib/setup/access";
import { createFirstSuperAdmin } from "@/lib/setup/claim";
import { readRecoveryHandoverRequirement } from "@/lib/setup/handover";
import { destroySetupSession, isSetupSessionAuthorized } from "@/lib/setup/session";
import { normalizeEmail } from "@/lib/utils/email";
import { fail, ok, type ActionResult } from "@/types/action";

const adminSchema = z.object({
  email: z.string().trim().max(320).pipe(z.email()),
  password: z.string().min(1).max(200),
  confirmPassword: z.string().min(1).max(200),
});

const brandSchema = z.object({
  organizationName: z.string().trim().min(1).max(120),
  organizationShortName: z.string().trim().min(1).max(60),
  siteDescription: z.string().trim().max(300).optional(),
});

const smtpSchema = z.object({
  preset: z.enum(["qq", "163", "resend", "custom"]),
  host: z.string().trim().max(255).optional(),
  port: z.coerce.number().int().min(1).max(65535).optional(),
  secure: z.boolean().optional(),
  user: z.string().trim().max(320).optional(),
  pass: z.string().max(512).optional(),
  from: z.string().trim().max(320).optional(),
});

const testEmailSchema = z.string().trim().max(320).pipe(z.email());

/** Step 1: the first super_admin claims the instance and closes the restore branch. */
export async function createSetupAdmin(input: {
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<ActionResult<{ email: string }>> {
  const parsed = adminSchema.safeParse(input);
  if (!parsed.success) return failValidation("请填写有效的邮箱与密码。");
  if (!isPasswordPolicySatisfied(parsed.data.password)) {
    return failValidation(PASSWORD_POLICY_MESSAGE);
  }
  if (parsed.data.password !== parsed.data.confirmPassword) {
    return failValidation("两次输入的密码不一致。");
  }
  if (!(await isSetupSessionAuthorized())) {
    return fail({
      code: ErrorCode.UNAUTHORIZED,
      message: "初始化会话无效，请重新打开一次性初始化链接。",
    });
  }
  try {
    const receipt = await createFirstSuperAdmin({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    revalidatePath("/setup");
    return ok({ email: receipt.email });
  } catch (error) {
    return actionError("createSetupAdmin", error);
  }
}

/** Step 2: after the maintainer confirms offline custody, ask the host to drop its key copy. */
export async function acknowledgeRecoveryKey(): Promise<ActionResult<void>> {
  try {
    const authorization = await requireSetupAdmin();
    try {
      submitMaintenanceRequest("clear_setup_age_key", { confirmedBy: authorization.userId });
    } catch (error) {
      if (error instanceof MaintenanceRequestError) {
        return fail({ code: ErrorCode.INTERNAL_ERROR, message: error.message });
      }
      throw error;
    }
    await db.transaction((tx) =>
      writeAuditInTx(tx, {
        // The host clears the key asynchronously; this records the request, not the deletion.
        action: "instance.setup.recovery_key_clear_requested",
        actorId: authorization.userId,
        targetId: String(INSTANCE_SETTINGS_ID),
      }),
    );
    revalidatePath("/setup");
    return ok(undefined);
  } catch (error) {
    return actionError("acknowledgeRecoveryKey", error);
  }
}

/** Step 3: organisation brand, replacing the static defaults. */
export async function saveSetupBrand(input: {
  organizationName: string;
  organizationShortName: string;
  siteDescription?: string;
}): Promise<ActionResult<void>> {
  const parsed = brandSchema.safeParse(input);
  if (!parsed.success) return failValidation("请填写组织名称与简称。");
  try {
    const authorization = await requireSetupAdmin();
    if (isServiceGroupManagedByEnv("brand")) {
      return fail({
        code: ErrorCode.FORBIDDEN,
        message: "品牌配置已由部署环境接管，请在服务器环境变量中修改。",
      });
    }
    await updateInstanceSettings(
      {
        organizationName: parsed.data.organizationName,
        organizationShortName: parsed.data.organizationShortName,
        siteDescription: parsed.data.siteDescription?.trim() || null,
      },
      authorization.userId,
    );
    revalidatePath("/setup");
    return ok(undefined);
  } catch (error) {
    return actionError("saveSetupBrand", error);
  }
}

export async function uploadSetupLogo(
  formData: FormData,
): Promise<ActionResult<{ assetId: string }>> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0)
    return failValidation("请选择要上传的 Logo 图片。");
  try {
    const authorization = await requireSetupAdmin();
    if (isServiceGroupManagedByEnv("brand")) {
      return fail({
        code: ErrorCode.FORBIDDEN,
        message: "品牌配置已由部署环境接管，请在服务器环境变量中修改。",
      });
    }
    const image = prepareStoredImage(
      "site-logo",
      "immutable",
      Buffer.from(await file.arrayBuffer()),
      file.type,
    );
    const { id } = await db.transaction((tx) => insertStoredAssetInTx(tx, image));
    await updateInstanceSettings({ logoAssetId: id }, authorization.userId);
    revalidatePath("/setup");
    return ok({ assetId: id });
  } catch (error) {
    return actionError("uploadSetupLogo", error);
  }
}

/** Step 4: store the sending configuration, or skip it entirely. */
export async function saveSetupSmtp(input: {
  preset: "qq" | "163" | "resend" | "custom";
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  from?: string;
}): Promise<ActionResult<void>> {
  const parsed = smtpSchema.safeParse(input);
  if (!parsed.success) return failValidation("发信配置填写有误，请检查后重试。");
  const host = parsed.data.host?.trim();
  const from = parsed.data.from?.trim();
  if (!host || !from) return failValidation("请填写发信服务器与发件人地址。");
  if (!isConfigMasterKeyAvailable()) {
    return fail({
      code: ErrorCode.INTERNAL_ERROR,
      message: "服务器未配置应用配置加密主密钥，无法保存发信凭据。",
    });
  }
  try {
    const authorization = await requireSetupAdmin();
    if (isServiceGroupManagedByEnv("smtp")) {
      return fail({
        code: ErrorCode.FORBIDDEN,
        message: "发信配置已由部署环境接管，请在服务器环境变量中修改。",
      });
    }
    const user = parsed.data.user?.trim() || null;
    const pass = parsed.data.pass ?? "";
    const existing = (await readInstanceSettings())?.smtpConfig ?? null;
    // A stored secret only stays valid while the connection identity is the same.
    const reusable = existing?.host === host && (existing?.user ?? null) === user;
    const keptSecret = reusable ? (existing?.pass ?? null) : null;
    if (Boolean(user) !== Boolean(pass || keptSecret)) {
      return failValidation(
        reusable
          ? "发信账号与密码需要同时填写或同时留空。"
          : "已切换发信服务商，请填写新的发信账号与密码。",
      );
    }
    await assertPublicSmtpHost(host, "发信服务器");
    await updateInstanceSettings(
      {
        smtpConfig: {
          host,
          port: parsed.data.port ?? null,
          secure: parsed.data.secure ?? true,
          user,
          pass: pass ? encryptSecret(pass) : keptSecret,
          from,
        },
      },
      authorization.userId,
    );
    revalidatePath("/setup");
    return ok(undefined);
  } catch (error) {
    return actionError("saveSetupSmtp", error);
  }
}

export async function sendSetupTestEmail(
  recipient: string,
): Promise<ActionResult<{ summary: string }>> {
  const parsed = testEmailSchema.safeParse(recipient);
  if (!parsed.success) return failValidation("请填写有效的收件邮箱。");
  try {
    const authorization = await requireSetupAdmin();
    const outcome = await runExternalServiceTest({
      service: "smtp",
      recipient: normalizeEmail(parsed.data),
      actorId: authorization.userId,
    });
    return outcome.ok
      ? ok({ summary: outcome.summary })
      : fail({ code: ErrorCode.VALIDATION_FAILED, message: outcome.summary });
  } catch (error) {
    return actionError("sendSetupTestEmail", error);
  }
}

/** Finish: lock /setup permanently. */
export async function completeSetup(): Promise<ActionResult<void>> {
  try {
    const authorization = await requireSetupAdmin();
    const handover = await readRecoveryHandoverRequirement();
    if (handover.required) {
      return fail({
        code: ErrorCode.VALIDATION_FAILED,
        message: handover.requested
          ? "宿主机还没有完成恢复私钥清理，请等待其完成后再结束初始化。"
          : "请先下载离线恢复密钥并确认已离线保管，再完成初始化。",
      });
    }
    const completed = await db.transaction(async (tx) => {
      const done = await completeInstanceSetupInTx(tx, new Date());
      if (done) {
        await writeAuditInTx(tx, {
          action: "instance.setup.complete",
          actorId: authorization.userId,
          targetId: String(INSTANCE_SETTINGS_ID),
        });
      }
      return done;
    });
    if (!completed) {
      return fail({ code: ErrorCode.FORBIDDEN, message: "初始化已完成或尚未认领。" });
    }
    await destroySetupSession();
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (error) {
    return actionError("completeSetup", error);
  }
}
