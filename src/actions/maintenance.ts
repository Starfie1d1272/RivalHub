"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { actionError, failValidation } from "@/lib/action-utils";
import { requireSuperAdmin } from "@/lib/auth/session";
import { readMaintenanceProtocol } from "@/lib/maintenance/protocol";
import { readMaintenanceReadiness } from "@/lib/maintenance/readiness";
import {
  assertMaintenanceWorkerAvailable,
  submitBackupNowRequest,
  submitBackupPolicyRequest,
  submitR2TestRequest,
  submitUpgradePolicyRequest,
  submitUpgradeRequest,
} from "@/lib/maintenance/requests";
import { fail, ok, type ActionResult } from "@/types/action";

const r2Schema = z.object({
  accountId: z.string().trim().min(1).max(64),
  accessKeyId: z.string().trim().min(1).max(200),
  secretAccessKey: z.string().trim().min(1).max(200),
  bucket: z.string().trim().min(1).max(120),
  objectKeyPrefix: z.string().trim().max(200).optional(),
});

const backupPolicySchema = z.object({
  retentionDays: z.coerce.number().int(),
  r2: r2Schema.nullable().optional(),
});

const upgradePolicySchema = z.object({
  enabled: z.boolean(),
  windowStart: z.string().trim().max(5),
  windowEnd: z.string().trim().max(5),
});

async function requireWorker() {
  const authorization = await requireSuperAdmin();
  assertMaintenanceWorkerAvailable(readMaintenanceProtocol().available);
  return authorization;
}

export async function requestUpgrade(input: {
  acknowledgeInProgress: boolean;
}): Promise<ActionResult<{ requestId: string }>> {
  if (typeof input?.acknowledgeInProgress !== "boolean") return failValidation("请求内容无效。");
  try {
    await requireWorker();
    const readiness = await readMaintenanceReadiness();
    if (!readiness.ready && !input.acknowledgeInProgress) {
      return fail({
        code: "VALIDATION_FAILED",
        message: "当前还有进行中的比赛或即将开始的比赛，请确认后再更新。",
      });
    }
    const request = submitUpgradeRequest();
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
    await requireWorker();
    const request = submitUpgradePolicyRequest(parsed.data);
    revalidatePath("/admin/settings");
    return ok({ requestId: request.requestId });
  } catch (error) {
    return actionError("saveAutoUpgradeWindow", error);
  }
}

export async function requestBackupNow(): Promise<ActionResult<{ requestId: string }>> {
  try {
    await requireWorker();
    const request = submitBackupNowRequest();
    revalidatePath("/admin/settings");
    return ok({ requestId: request.requestId });
  } catch (error) {
    return actionError("requestBackupNow", error);
  }
}

export async function saveBackupPolicy(input: {
  retentionDays: number;
  r2?: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucket: string;
    objectKeyPrefix?: string;
  } | null;
}): Promise<ActionResult<{ requestId: string }>> {
  const parsed = backupPolicySchema.safeParse(input);
  if (!parsed.success) return failValidation("备份配置填写有误，请检查后重试。");
  try {
    await requireWorker();
    const request = await submitBackupPolicyRequest({
      retentionDays: parsed.data.retentionDays,
      r2: parsed.data.r2 ?? null,
    });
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
    await requireWorker();
    const request = await submitR2TestRequest({ r2: parsed.data.r2 ?? null });
    revalidatePath("/admin/settings");
    return ok({ requestId: request.requestId });
  } catch (error) {
    return actionError("requestR2Test", error);
  }
}
