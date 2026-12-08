import { AppError, ErrorCode } from "@/lib/errors";
import { assertRestoreBranchOpen } from "@/lib/setup/access";
import { assertSameSiteRequest } from "@/lib/setup/http";
import { RestoreUploadError, receiveRestoreArchive } from "@/lib/setup/restore";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function failure(error: unknown): Response {
  if (error instanceof RestoreUploadError) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers: NO_STORE_HEADERS },
    );
  }
  if (error instanceof AppError) {
    const status =
      error.code === ErrorCode.UNAUTHORIZED ? 401 : error.code === ErrorCode.FORBIDDEN ? 403 : 500;
    return Response.json({ error: error.message }, { status, headers: NO_STORE_HEADERS });
  }
  return Response.json(
    { error: "备份上传失败，请重试。" },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}

/**
 * Streams `application/octet-stream` straight into the host staging directory.
 * Nothing buffers the archive in memory and no multipart or server action is
 * involved.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    assertSameSiteRequest(request);
    await assertRestoreBranchOpen();
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.startsWith("application/octet-stream")) {
      return Response.json(
        { error: "请以 application/octet-stream 直接上传备份文件。" },
        { status: 415, headers: NO_STORE_HEADERS },
      );
    }
    const receipt = await receiveRestoreArchive(request);
    return Response.json(receipt, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return failure(error);
  }
}
