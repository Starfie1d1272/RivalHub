"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db/client";
import { actionError, failValidation } from "@/lib/action-utils";
import { writeAuditInTx } from "@/lib/audit/write";
import { requireSuperAdmin } from "@/lib/auth/session";
import { readMaintenanceProtocol } from "@/lib/maintenance/protocol";
import { readMaintenanceReadiness } from "@/lib/maintenance/readiness";
import {
  evaluateUpgradeEligibility,
  fetchLatestReleaseManifest,
  parseSemver,
} from "@/lib/maintenance/release-manifest";
import {
  assertMaintenanceWorkerAvailable,
  submitBackupNowRequest,
  submitBackupPolicyRequest,
  submitR2TestRequest,
  submitUpgradePolicyRequest,
  submitUpgradeRequest,
} from "@/lib/maintenance/requests";
import { INSTANCE_SETTINGS_ID } from "@/lib/settings/service";
import { fail, ok, type ActionResult } from "@/types/action";

const r2Schema = z.object({
  accountId: z.string().trim().min(1).max(64),
  accessKeyId: z.string().trim().min(1).max(200),
  secretAccessKey: z.string().trim().min(1).max(200),
  bucket: z.string().trim().min(1).max(120),
  objectKeyPrefix: z.string().trim().max(200).optional(),
});

const backupPolicySchema = z.object({
  localCopies: z.coerce.number().int(),
  retentionDays: z.coerce.number().int(),
  r2: r2Schema.nullable().optional(),
  clearR2: z.boolean().optional(),
});

const upgradePolicySchema = z.object({
  enabled: z.boolean(),
  windowStart: z.string().trim().max(5),
  windowEnd: z.string().trim().max(5),
});

const upgradeSchema = z.object({
  targetTag: z.string().trim().min(1).max(64),
  acknowledgeInProgress: z.boolean(),
});

async function requireWorker() {
  const authorization = await requireSuperAdmin();
  assertMaintenanceWorkerAvailable(readMaintenanceProtocol().available);
  return authorization;
}

/** Every maintenance request is a privileged mutation and keeps an audit fact. */
async function recordMaintenanceRequest(
  actorId: string,
  request: { requestId: string },
  action: string,
): Promise<void> {
  await db.transaction((tx) =>
    writeAuditInTx(tx, {
      action: "instance.maintenance.request",
      actorId,
      targetId: String(INSTANCE_SETTINGS_ID),
      meta: { requestId: request.requestId, action },
    }),
  );
}

export async function requestUpgrade(input: {
  targetTag: string;
  acknowledgeInProgress: boolean;
}): Promise<ActionResult<{ requestId: string }>> {
  const parsed = upgradeSchema.safeParse(input);
  if (!parsed.success) return failValidation("请求内容无效。");
  try {
    const authorization = await requireWorker();

    // The browser only displays eligibility; the host request re-derives it.
    // Mirrors are display-only: upgrades must come from the trusted source.
    const manifest = await fetchLatestReleaseManifest(process.env, { allowMirrors: false });
    if (!manifest) {
      return fail({ code: "VALIDATION_FAILED", message: "暂时读不到最新发行版信息，请稍后重试。" });
    }
    if (manifest.tag !== parsed.data.targetTag) {
      return fail({
        code: "VALIDATION_FAILED",
        message: "目标版本与最新稳定发行版不一致，请刷新页面后重试。",
      });
    }
    if ((parseSemver(manifest.tag)?.prerelease.length ?? 0) > 0) {
      return fail({ code: "VALIDATION_FAILED", message: "一键更新只支持稳定发行版。" });
    }
    const currentTag = process.env.RIVALHUB_RELEASE_TAG?.trim() ?? "";
    const eligibility = evaluateUpgradeEligibility(currentTag, manifest);
    if (!eligibility.autoUpgradeAllowed) {
      return fail({
        code: "VALIDATION_FAILED",
        message:
          eligibility.upgradeNotice ?? "当前版本不满足一键更新的条件，请按发行说明手工升级。",
      });
    }

    const readiness = await readMaintenanceReadiness();
    if (!readiness.ready && !parsed.data.acknowledgeInProgress) {
      return fail({
        code: "VALIDATION_FAILED",
        message: "当前还有进行中的比赛或即将开始的比赛，请确认后再更新。",
      });
    }
    const request = submitUpgradeRequest({
      targetTag: parsed.data.targetTag,
      forceDuringMatch: parsed.data.acknowledgeInProgress,
    });
    await recordMaintenanceRequest(authorization.userId, request, "upgrade");
    revalidatePath("/admin/settings");
    return ok({ requestId: request.requestId });
  } catch (error) {
    return actionError("requestUpgrade", error);
  }
}

export async function saveAutoUpgradeWindow(input: {
  enabled: boolean;
  windowStart: string;
  windowEnd: string;
}): Promise<ActionResult<{ requestId: string }>> {
  const parsed = upgradePolicySchema.safeParse(input);
  if (!parsed.success) return failValidation("更新时段填写有误，请检查后重试。");
  try {
    const authorization = await requireWorker();
    const request = submitUpgradePolicyRequest(parsed.data);
    await recordMaintenanceRequest(authorization.userId, request, "configure_upgrade");
    revalidatePath("/admin/settings");
    return ok({ requestId: request.requestId });
  } catch (error) {
    return actionError("saveAutoUpgradeWindow", error);
  }
}

export async function requestBackupNow(): Promise<ActionResult<{ requestId: string }>> {
  try {
    const authorization = await requireWorker();
    const request = submitBackupNowRequest();
    await recordMaintenanceRequest(authorization.userId, request, "backup_now");
    revalidatePath("/admin/settings");
    return ok({ requestId: request.requestId });
  } catch (error) {
    return actionError("requestBackupNow", error);
  }
}

export async function saveBackupPolicy(input: {
  localCopies: number;
  retentionDays: number;
  r2?: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucket: string;
    objectKeyPrefix?: string;
  } | null;
  clearR2?: boolean;
}): Promise<ActionResult<{ requestId: string }>> {
  const parsed = backupPolicySchema.safeParse(input);
  if (!parsed.success) return failValidation("备份配置填写有误，请检查后重试。");
  try {
    const authorization = await requireWorker();
    const request = await submitBackupPolicyRequest({
      localCopies: parsed.data.localCopies,
      retentionDays: parsed.data.retentionDays,
      r2: parsed.data.r2 ?? null,
      clearR2: parsed.data.clearR2 === true,
    });
    await recordMaintenanceRequest(authorization.userId, request, "configure_backup");
    revalidatePath("/admin/settings");
    return ok({ requestId: request.requestId });
  } catch (error) {
    return actionError("saveBackupPolicy", error);
  }
}

export async function requestR2Test(input: {
  r2?: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucket: string;
    objectKeyPrefix?: string;
  } | null;
}): Promise<ActionResult<{ requestId: string }>> {
  const parsed = z.object({ r2: r2Schema.nullable().optional() }).safeParse(input);
  if (!parsed.success) return failValidation("R2 凭据填写有误，请检查后重试。");
  try {
    const authorization = await requireWorker();
    const request = await submitR2TestRequest({ r2: parsed.data.r2 ?? null });
    await recordMaintenanceRequest(authorization.userId, request, "test_r2");
    revalidatePath("/admin/settings");
    return ok({ requestId: request.requestId });
  } catch (error) {
    return actionError("requestR2Test", error);
  }
}
