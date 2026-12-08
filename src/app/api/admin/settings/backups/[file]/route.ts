import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { Readable } from "node:stream";

import { requireSuperAdmin } from "@/lib/auth/session";
import { AppError, ErrorCode } from "@/lib/errors";
import { isMaintenanceDownloadName } from "@/lib/maintenance/admin-view";
import { maintenanceDownloadsDirectory } from "@/lib/maintenance/protocol";
import { assertSameSiteRequest } from "@/lib/setup/http";

const HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

function failure(error: unknown): Response {
  if (error instanceof AppError) {
    const status =
      error.code === ErrorCode.UNAUTHORIZED
        ? 401
        : error.code === ErrorCode.FORBIDDEN
          ? 403
          : error.code === ErrorCode.NOT_FOUND
            ? 404
            : 500;
    return Response.json({ error: error.message }, { status, headers: HEADERS });
  }
  return Response.json({ error: "备份下载失败，请稍后重试。" }, { status: 500, headers: HEADERS });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ file: string }> },
): Promise<Response> {
  try {
    assertSameSiteRequest(request);
    await requireSuperAdmin();
    const { file } = await context.params;
    if (!isMaintenanceDownloadName(file)) {
      throw new AppError(ErrorCode.NOT_FOUND, "备份文件不存在。");
    }
    const directory = maintenanceDownloadsDirectory();
    const filePath = resolve(join(directory, file));
    if (!filePath.startsWith(resolve(directory) + sep)) {
      throw new AppError(ErrorCode.NOT_FOUND, "备份文件不存在。");
    }
    const stats = await stat(filePath).catch(() => null);
    if (!stats?.isFile()) throw new AppError(ErrorCode.NOT_FOUND, "备份文件不存在。");

    return new Response(Readable.toWeb(createReadStream(filePath)) as ReadableStream, {
      status: 200,
      headers: {
        ...HEADERS,
        "Content-Type": "application/octet-stream",
        "Content-Length": String(stats.size),
        "Content-Disposition": `attachment; filename="${file}"`,
      },
    });
  } catch (error) {
    return failure(error);
  }
}
