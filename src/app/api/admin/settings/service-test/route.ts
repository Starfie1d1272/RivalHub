import { requireSuperAdmin } from "@/lib/auth/session";
import { AppError, ErrorCode } from "@/lib/errors";
import { runtimePublicValue } from "@/lib/runtime/public-config";
import { runExternalServiceTest, serviceTestInput } from "@/lib/settings/service-test";
import { fail, ok } from "@/types/action";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };

function failure(error: unknown): Response {
  if (error instanceof AppError) {
    const status =
      error.code === ErrorCode.UNAUTHORIZED
        ? 401
        : error.code === ErrorCode.FORBIDDEN
          ? 403
          : error.code === ErrorCode.VALIDATION_FAILED
            ? 400
            : 500;
    return Response.json(fail({ code: error.code, message: error.message }), { status, headers });
  }
  return Response.json(
    fail({ code: ErrorCode.INTERNAL_ERROR, message: "实测请求失败，请稍后重试。" }),
    { status: 500, headers },
  );
}

function assertSameOrigin(request: Request): void {
  const appUrl =
    runtimePublicValue("NEXT_PUBLIC_APP_URL") ??
    (process.env.NODE_ENV !== "production" ? request.url : "");
  let origin: string | null = null;
  try {
    const url = new URL(appUrl);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) {
      origin = url.origin;
    }
  } catch {
    /* Fail closed. */
  }
  if (!origin || request.headers.get("origin") !== origin) {
    throw new AppError(ErrorCode.FORBIDDEN, "请求来源无效。");
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    assertSameOrigin(request);
    const authorization = await requireSuperAdmin();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(ErrorCode.VALIDATION_FAILED, "请求内容无效。");
    }
    const parsed = serviceTestInput.safeParse(body);
    if (!parsed.success) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, "请求内容无效。");
    }
    return Response.json(
      ok(await runExternalServiceTest({ ...parsed.data, actorId: authorization.userId })),
      { headers },
    );
  } catch (error) {
    return failure(error);
  }
}
