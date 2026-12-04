import { readManualEducationEvidence } from "@/lib/education/evidence-access";
import { ErrorCode, isAppErrorCode } from "@/lib/errors";
import { withRouteObservability } from "@/lib/observability/route";
import { captureException } from "@/lib/observability/server";

function privateEvidenceResponse(status: number, asset?: { bytes: Buffer; contentType: string }) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  });
  if (asset) headers.set("Content-Type", asset.contentType);
  return new Response(asset ? new Uint8Array(asset.bytes) : null, { status, headers });
}

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteContext) {
  return withRouteObservability(
    request,
    "/admin/education-verifications/[id]/evidence",
    async () => {
      try {
        const { id } = await params;
        const asset = await readManualEducationEvidence({ id });
        return privateEvidenceResponse(200, asset);
      } catch (error) {
        if (isAppErrorCode(error, ErrorCode.UNAUTHORIZED)) return privateEvidenceResponse(401);
        if (isAppErrorCode(error, ErrorCode.FORBIDDEN)) return privateEvidenceResponse(403);
        if (
          isAppErrorCode(error, ErrorCode.NOT_FOUND) ||
          isAppErrorCode(error, ErrorCode.VALIDATION_FAILED)
        ) {
          return privateEvidenceResponse(404);
        }
        captureException("education.evidence.view_failed", error, {
          scope: "education",
          operation: "evidence.view",
          errorClass: "application",
          retryable: true,
        });
        return privateEvidenceResponse(500);
      }
    },
  );
}
