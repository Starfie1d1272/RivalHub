import { authenticateDakRequest } from "@/lib/demo-integration/pairing";
import { DAK_ARCHIVE_PRECONDITION_VERSION } from "@/lib/demo-integration/contracts";
import { readRivalHubEvents } from "@/lib/demo-integration/read";
import {
  withIntegrationRequest,
  integrationJson,
  integrationOptions,
} from "@/lib/demo-integration/http";

export async function OPTIONS(request: Request): Promise<Response> {
  return integrationOptions(request);
}

export async function GET(request: Request): Promise<Response> {
  return withIntegrationRequest(
    request,
    "/api/integrations/dak/events",
    "events.read",
    async (diagnostics) => {
      const principal = await authenticateDakRequest(request, "event:read");
      diagnostics.phase = "read";
      // Published clients use strict schemas, so the default wire shape stays v1.
      const query = new URL(request.url).searchParams;
      const events = await readRivalHubEvents(principal.pairing, {
        includeSeriesDisposition: query.get("seriesDisposition") === "1",
        includeArchiveStatus: query.get("archiveStatus") === "1",
      });
      return integrationJson(request, {
        ...events,
        ...(query.get("archivePrecondition") === "1"
          ? { archivePrecondition: DAK_ARCHIVE_PRECONDITION_VERSION }
          : {}),
      });
    },
  );
}
