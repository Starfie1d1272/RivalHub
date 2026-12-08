import { z } from "zod";

import { db } from "@/db/client";
import { writeAuditInTx } from "@/lib/audit/write";
import { AppError, ErrorCode } from "@/lib/errors";
import { BoundedBodyError, readBoundedRequestJson } from "@/lib/integrations/http-body";
import { INSTANCE_SETTINGS_ID } from "@/lib/settings/service";
import { assertRestoreBranchOpen } from "@/lib/setup/access";
import { assertSameSiteRequest } from "@/lib/setup/http";
import { submitRestoreRequestGuarded } from "@/lib/setup/restore";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };
const RESTORE_SUBMIT_MAX_BYTES = 16 * 1024;

const restoreSchema = z.object({
  source: z.enum(["upload", "r2"]),
  archiveFileName: z.string().max(120).nullish(),
  agePrivateKey: z.string().min(1).max(8192),
  retry: z.boolean().optional(),
  r2: z
    .object({
      accountId: z.string().trim().min(1).max(128),
      accessKeyId: z.string().trim().min(1).max(256),
      secretAccessKey: z.string().trim().min(1).max(256),
      bucket: z.string().trim().min(1).max(128),
      objectKey: z.string().trim().min(1).max(512),
    })
    .nullish(),
});

function failure(error: unknown): Response {
  if (error instanceof BoundedBodyError || error instanceof AppError) {
    const status =
      error instanceof BoundedBodyError
        ? error.code === "payload_too_large"
          ? 413
          : 400
        : error.code === ErrorCode.UNAUTHORIZED
          ? 401
          : error.code === ErrorCode.FORBIDDEN
            ? 403
            : error.code === ErrorCode.VALIDATION_FAILED
              ? 400
              : 500;
    const message = error instanceof BoundedBodyError ? "请求内容无效。" : error.message;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
  return Response.json(
    { error: "恢复请求提交失败，请稍后重试。" },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}

export async function POST(request: Request): Promise<Response> {
  try {
    assertSameSiteRequest(request);
    await assertRestoreBranchOpen();
    const parsed = restoreSchema.safeParse(
      await readBoundedRequestJson(request, RESTORE_SUBMIT_MAX_BYTES, 10_000),
    );
    if (!parsed.success) {
      return Response.json(
        { error: "恢复请求内容无效，请检查后重试。" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    const submitted = await submitRestoreRequestGuarded(parsed.data);
    await db.transaction((tx) =>
      writeAuditInTx(tx, {
        action: "instance.setup.restore_request",
        actorId: "system",
        targetId: String(INSTANCE_SETTINGS_ID),
        meta: { source: parsed.data.source, requestId: submitted.requestId },
      }),
    );
    return Response.json(
      { requestId: submitted.requestId },
      { status: 202, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return failure(error);
  }
}
