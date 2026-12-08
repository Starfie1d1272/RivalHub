import { AppError, ErrorCode } from "@/lib/errors";
import { assertSameSiteRequest } from "@/lib/setup/http";
import { RECOVERY_KEY_FILE_NAME, readPendingRecoveryKey } from "@/lib/setup/recovery-key";
import { requireSetupAdmin } from "@/lib/setup/access";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function failure(error: unknown): Response {
  if (error instanceof AppError) {
    const status =
      error.code === ErrorCode.UNAUTHORIZED ? 401 : error.code === ErrorCode.FORBIDDEN ? 403 : 500;
    return Response.json({ error: error.message }, { status, headers: NO_STORE_HEADERS });
  }
  return Response.json(
    { error: "恢复密钥暂时无法读取，请稍后重试。" },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}

/** The private key is downloadable exactly once, while /setup is still open. */
export async function GET(request: Request): Promise<Response> {
  try {
    assertSameSiteRequest(request);
    await requireSetupAdmin();
    const state = readPendingRecoveryKey();
    if (state.status !== "ready") {
      return Response.json(
        { error: "服务器上没有待下载的恢复私钥。" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }
    return new Response(state.document, {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${RECOVERY_KEY_FILE_NAME}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
