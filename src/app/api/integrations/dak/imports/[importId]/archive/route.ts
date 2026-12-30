import {
  DemoArchiveError,
  readArchivePrecondition,
  readDemoArchive,
  storeDemoArchive,
} from "@/lib/demo-integration/archive";
import {
  integrationJson,
  integrationOptions,
  withIntegrationRequest,
} from "@/lib/demo-integration/http";
import { DAK_ARCHIVE_PRECONDITION_VERSION } from "@/lib/demo-integration/contracts";
import { authenticateDakRequest } from "@/lib/demo-integration/pairing";

export async function OPTIONS(request: Request): Promise<Response> {
  return integrationOptions(request);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ importId: string }> },
): Promise<Response> {
  return withIntegrationRequest(
    request,
    "/api/integrations/dak/imports/[importId]/archive",
    "archive.store",
    async (diagnostics) => {
      const { pairing } = await authenticateDakRequest(request, "demo:submit");
      try {
        diagnostics.phase = "read";
        const precondition = readArchivePrecondition(request);
        const archive = await readDemoArchive(request);
        const { importId } = await context.params;
        diagnostics.phase = "domain";
        const receipt = await storeDemoArchive(importId, pairing.id, archive, precondition);
        return integrationJson(request, {
          ...receipt,
          ...(precondition ? { precondition: DAK_ARCHIVE_PRECONDITION_VERSION } : {}),
        });
      } catch (error) {
        if (!(error instanceof DemoArchiveError)) throw error;
        return integrationJson(
          request,
          {
            error: {
              code: error.status === 409 ? "CONTENT_CONFLICT" : "VALIDATION_FAILED",
              message: error.message,
            },
          },
          { status: error.status },
        );
      }
    },
  );
}
