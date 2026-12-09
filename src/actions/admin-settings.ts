"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db/client";
import { actionError, failValidation } from "@/lib/action-utils";
import { prepareStoredImage } from "@/lib/assets/image";
import { insertStoredAssetInTx } from "@/lib/assets/storage";
import { requireSuperAdmin } from "@/lib/auth/session";
import { ErrorCode } from "@/lib/errors";
import { encryptSecret, isConfigMasterKeyAvailable } from "@/lib/settings/crypto";
import {
  isServiceGroupManagedByEnv,
  readInstanceSettings,
  updateInstanceSettings,
  type SettingsServiceGroup,
} from "@/lib/settings/service";
import { OCR_DEFAULT_API_URL, OCR_DEFAULT_MODEL } from "@/lib/settings/service";
import { assertPublicHttpsEndpoint, assertPublicSmtpHost } from "@/lib/settings/endpoint-guard";
import { fail, ok, type ActionResult } from "@/types/action";

const brandSchema = z.object({
  organizationName: z.string().trim().min(1).max(120),
  organizationShortName: z.string().trim().min(1).max(60),
  siteDescription: z.string().trim().max(300).optional(),
});

const smtpSchema = z.object({
  host: z.string().trim().max(255),
  port: z.coerce.number().int().min(1).max(65535).optional(),
  secure: z.boolean().optional(),
  user: z.string().trim().max(320).optional(),
  pass: z.string().max(512).optional(),
  from: z.string().trim().max(320),
  clear: z.boolean().optional(),
});

const steamSchema = z.object({
  apiKey: z.string().trim().max(512),
  clear: z.boolean().optional(),
});

const ocrSchema = z.object({
  provider: z.string().trim().max(40).optional(),
  apiKey: z.string().trim().max(512),
  apiUrl: z.string().trim().max(500).optional(),
  model: z.string().trim().max(200).optional(),
  clear: z.boolean().optional(),
});

const turnstileSchema = z.object({
  siteKey: z.string().trim().max(200),
  secretKey: z.string().trim().max(512),
  clear: z.boolean().optional(),
});

function refuseEnvManaged(group: SettingsServiceGroup, label: string): ActionResult<never> {
  return fail({
    code: ErrorCode.FORBIDDEN,
    message: `${label}已由部署环境接管，请在服务器环境变量中修改。`,
  });
}

function requireMasterKey(label: string): ActionResult<never> | null {
  if (isConfigMasterKeyAvailable()) return null;
  return fail({
    code: ErrorCode.INTERNAL_ERROR,
    message: `服务器未配置应用配置加密主密钥，无法保存${label}。`,
  });
}

export async function saveAdminBrand(input: {
  organizationName: string;
  organizationShortName: string;
  siteDescription?: string;
}): Promise<ActionResult<void>> {
  const parsed = brandSchema.safeParse(input);
  if (!parsed.success) return failValidation("请填写组织名称与简称。");
  try {
    const authorization = await requireSuperAdmin();
    if (isServiceGroupManagedByEnv("brand")) return refuseEnvManaged("brand", "品牌配置");
    await updateInstanceSettings(
      {
        organizationName: parsed.data.organizationName,
        organizationShortName: parsed.data.organizationShortName,
        siteDescription: parsed.data.siteDescription?.trim() || null,
      },
      authorization.userId,
    );
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (error) {
    return actionError("saveAdminBrand", error);
  }
}

export async function uploadAdminLogo(
  formData: FormData,
): Promise<ActionResult<{ assetId: string; path: string }>> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0)
    return failValidation("请选择要上传的 Logo 图片。");
  try {
    const authorization = await requireSuperAdmin();
    if (isServiceGroupManagedByEnv("brand")) return refuseEnvManaged("brand", "品牌配置");
    const image = prepareStoredImage(
      "site-logo",
      "immutable",
      Buffer.from(await file.arrayBuffer()),
      file.type,
    );
    const asset = await db.transaction((tx) => insertStoredAssetInTx(tx, image));
    await updateInstanceSettings({ logoAssetId: asset.id }, authorization.userId);
    revalidatePath("/", "layout");
    return ok({ assetId: asset.id, path: asset.path });
  } catch (error) {
    return actionError("uploadAdminLogo", error);
  }
}

export async function setPublicRegistration(enabled: boolean): Promise<ActionResult<void>> {
  if (typeof enabled !== "boolean") return failValidation("请求内容无效。");
  try {
    const authorization = await requireSuperAdmin();
    await updateInstanceSettings({ publicRegistrationEnabled: enabled }, authorization.userId);
    revalidatePath("/admin/settings");
    return ok(undefined);
  } catch (error) {
    return actionError("setPublicRegistration", error);
  }
}

export async function saveAdminSmtp(input: {
  host: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  from: string;
  clear?: boolean;
}): Promise<ActionResult<void>> {
  const parsed = smtpSchema.safeParse(input);
  if (!parsed.success) return failValidation("发信配置填写有误，请检查后重试。");
  try {
    const authorization = await requireSuperAdmin();
    if (isServiceGroupManagedByEnv("smtp")) return refuseEnvManaged("smtp", "发信配置");
    if (parsed.data.clear === true) {
      await updateInstanceSettings({ smtpConfig: null }, authorization.userId);
      revalidatePath("/admin/settings");
      return ok(undefined);
    }
    if (!parsed.data.host || !parsed.data.from) {
      return failValidation("请填写发信服务器与发件人地址。");
    }
    const masterKeyError = requireMasterKey("发信凭据");
    if (masterKeyError) return masterKeyError;
    await assertPublicSmtpHost(parsed.data.host, "发信服务器");
    const existing = (await readInstanceSettings())?.smtpConfig ?? null;
    const user = parsed.data.user?.trim() || null;
    const pass = parsed.data.pass ?? "";
    // A stored secret only stays valid while the connection identity is the same.
    const reusable = existing?.host === parsed.data.host && (existing?.user ?? null) === user;
    const keptSecret = reusable ? (existing?.pass ?? null) : null;
    if (Boolean(user) !== Boolean(pass || keptSecret)) {
      return failValidation(
        reusable
          ? "发信账号与密码需要同时填写或同时留空。"
          : "已切换发信服务商，请填写新的发信账号与密码。",
      );
    }
    await updateInstanceSettings(
      {
        smtpConfig: {
          host: parsed.data.host,
          port: parsed.data.port ?? null,
          secure: parsed.data.secure ?? true,
          user,
          pass: pass ? encryptSecret(pass) : keptSecret,
          from: parsed.data.from,
        },
      },
      authorization.userId,
    );
    revalidatePath("/admin/settings");
    return ok(undefined);
  } catch (error) {
    return actionError("saveAdminSmtp", error);
  }
}

export async function saveAdminSteam(input: {
  apiKey: string;
  clear?: boolean;
}): Promise<ActionResult<void>> {
  const parsed = steamSchema.safeParse(input);
  if (!parsed.success) return failValidation("Steam 密钥填写有误。");
  try {
    const authorization = await requireSuperAdmin();
    if (isServiceGroupManagedByEnv("steam")) return refuseEnvManaged("steam", "Steam 配置");
    if (parsed.data.clear === true) {
      await updateInstanceSettings({ steamConfig: null }, authorization.userId);
      revalidatePath("/admin/settings");
      return ok(undefined);
    }
    if (!parsed.data.apiKey) {
      return failValidation("请填写 Steam Web API Key，或使用「清除配置」清空。");
    }
    const masterKeyError = requireMasterKey("Steam 密钥");
    if (masterKeyError) return masterKeyError;
    await updateInstanceSettings(
      { steamConfig: { apiKey: encryptSecret(parsed.data.apiKey) } },
      authorization.userId,
    );
    revalidatePath("/admin/settings");
    return ok(undefined);
  } catch (error) {
    return actionError("saveAdminSteam", error);
  }
}

export async function saveAdminOcr(input: {
  provider?: string;
  apiKey: string;
  apiUrl?: string;
  model?: string;
  clear?: boolean;
}): Promise<ActionResult<void>> {
  const parsed = ocrSchema.safeParse(input);
  if (!parsed.success) return failValidation("识别服务配置填写有误，请检查后重试。");
  try {
    const authorization = await requireSuperAdmin();
    if (isServiceGroupManagedByEnv("ocr")) return refuseEnvManaged("ocr", "识别服务配置");
    if (parsed.data.clear === true) {
      await updateInstanceSettings({ ocrConfig: null }, authorization.userId);
      revalidatePath("/admin/settings");
      return ok(undefined);
    }
    const masterKeyError = requireMasterKey("识别服务密钥");
    if (masterKeyError) return masterKeyError;
    const existing = (await readInstanceSettings())?.ocrConfig ?? null;
    const apiUrl = parsed.data.apiUrl?.trim() || OCR_DEFAULT_API_URL;
    await assertPublicHttpsEndpoint(apiUrl, "识别服务地址");
    const apiKey = parsed.data.apiKey;
    if (!apiKey && !existing?.apiKey) {
      return failValidation("请填写识别服务 API Key，或使用「清除配置」清空。");
    }
    await updateInstanceSettings(
      {
        ocrConfig: {
          provider: parsed.data.provider?.trim() || existing?.provider || "siliconflow",
          apiUrl,
          model: parsed.data.model?.trim() || OCR_DEFAULT_MODEL,
          apiKey: apiKey ? encryptSecret(apiKey) : (existing?.apiKey ?? null),
        },
      },
      authorization.userId,
    );
    revalidatePath("/admin/settings");
    return ok(undefined);
  } catch (error) {
    return actionError("saveAdminOcr", error);
  }
}

export async function saveAdminTurnstile(input: {
  siteKey: string;
  secretKey: string;
  clear?: boolean;
}): Promise<ActionResult<void>> {
  const parsed = turnstileSchema.safeParse(input);
  if (!parsed.success) return failValidation("验证码配置填写有误，请检查后重试。");
  try {
    const authorization = await requireSuperAdmin();
    if (isServiceGroupManagedByEnv("turnstile")) return refuseEnvManaged("turnstile", "验证码配置");
    if (parsed.data.clear === true) {
      await updateInstanceSettings({ turnstileConfig: null }, authorization.userId);
      revalidatePath("/admin/settings");
      return ok(undefined);
    }
    const masterKeyError = requireMasterKey("验证码私钥");
    if (masterKeyError) return masterKeyError;
    const existing = (await readInstanceSettings())?.turnstileConfig ?? null;
    if (!parsed.data.siteKey) return failValidation("请填写验证码站点密钥。");
    await updateInstanceSettings(
      {
        turnstileConfig: {
          siteKey: parsed.data.siteKey,
          secretKey: parsed.data.secretKey
            ? encryptSecret(parsed.data.secretKey)
            : (existing?.secretKey ?? null),
        },
      },
      authorization.userId,
    );
    revalidatePath("/admin/settings");
    return ok(undefined);
  } catch (error) {
    return actionError("saveAdminTurnstile", error);
  }
}
