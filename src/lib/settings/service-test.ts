import "server-only";

import { z } from "zod";

import type { InstanceServiceKey } from "@/db/schema";
import { sendTestEmail } from "@/lib/auth/mail";
import { verifyTurnstileToken } from "@/lib/auth/turnstile";
import { testOcrSampleRecognition } from "@/lib/ocr/sample";
import { testSteamConnectivity } from "@/lib/steam";

import { assertPublicHttpsEndpoint, assertPublicSmtpHost } from "./endpoint-guard";
import {
  readEffectiveOcrConfig,
  readEffectiveSmtpConfig,
  recordServiceTestResult,
} from "./service";

export const serviceTestInput = z.object({
  service: z.enum(["smtp", "steam", "ocr", "turnstile"]),
  recipient: z.email().max(320).optional(),
  turnstileToken: z.string().max(4096).optional(),
});

export interface ServiceTestOutcome {
  service: InstanceServiceKey;
  ok: boolean;
  category: string | null;
  summary: string;
  testedAt: string;
}

const TURNSTILE_SUMMARIES = {
  unconfigured: "尚未配置 Turnstile 密钥，请先填写站点密钥与私钥。",
  unavailable: "无法连接 Turnstile 校验服务，请检查服务器网络。",
  passed: "Turnstile 校验通过。",
} as const;

/**
 * Every check performs a real call against the configured provider. Only the
 * last result and its human-readable summary are persisted.
 */
export async function runExternalServiceTest(input: {
  service: InstanceServiceKey;
  recipient?: string;
  turnstileToken?: string;
  actorId: string;
}): Promise<ServiceTestOutcome> {
  const testedAt = new Date();
  const { ok, category, summary } = await runTest(input);
  await recordServiceTestResult(
    input.service,
    {
      lastTestedAt: testedAt.toISOString(),
      lastTestStatus: ok ? "success" : "failure",
      lastTestSummary: summary,
    },
    input.actorId,
  );
  return { service: input.service, ok, category, summary, testedAt: testedAt.toISOString() };
}

async function runTest(input: {
  service: InstanceServiceKey;
  recipient?: string;
  turnstileToken?: string;
}): Promise<{ ok: boolean; category: string | null; summary: string }> {
  switch (input.service) {
    case "smtp": {
      if (!input.recipient) {
        return { ok: false, category: "invalid_config", summary: "请填写接收测试邮件的邮箱。" };
      }
      const smtp = await readEffectiveSmtpConfig();
      if (smtp && !smtp.managedByEnv) await assertPublicSmtpHost(smtp.host, "发信服务器");
      const result = await sendTestEmail(input.recipient);
      return {
        ok: result.ok,
        category: result.ok ? null : result.category,
        summary: result.summary,
      };
    }
    case "steam": {
      const result = await testSteamConnectivity();
      return {
        ok: result.ok,
        category: result.ok ? null : result.category,
        summary: result.summary,
      };
    }
    case "ocr": {
      const ocr = await readEffectiveOcrConfig();
      if (ocr && !ocr.managedByEnv) await assertPublicHttpsEndpoint(ocr.apiUrl, "识别服务地址");
      const result = await testOcrSampleRecognition();
      return {
        ok: result.ok,
        category: result.ok ? null : result.category,
        summary: result.summary,
      };
    }
    case "turnstile": {
      const result = await verifyTurnstileToken(input.turnstileToken, "settings.turnstile_test");
      if (result.status === "passed") {
        return { ok: true, category: null, summary: TURNSTILE_SUMMARIES.passed };
      }
      if (result.status === "skipped") {
        return { ok: false, category: "unconfigured", summary: TURNSTILE_SUMMARIES.unconfigured };
      }
      if (result.status === "unavailable") {
        return { ok: false, category: "unavailable", summary: TURNSTILE_SUMMARIES.unavailable };
      }
      return {
        ok: false,
        category: "rejected",
        summary: `Turnstile 校验未通过（${result.errorCodes.join(", ") || "unknown"}）。`,
      };
    }
  }
}
