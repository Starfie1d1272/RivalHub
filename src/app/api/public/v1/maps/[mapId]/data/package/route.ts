import { archiveResponse, publicGet, publicResource } from "@/lib/public-api/http";
import {
  readMapArchiveBytes,
  readMapArchiveMetadata,
  requirePublicMap,
} from "@/lib/public-api/matches";
import { readId } from "@/lib/public-api/parameters";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

async function serveArchive(
  request: Request,
  context: { params: Promise<{ mapId: string }> },
  includeBody: boolean,
) {
  const mapId = readId((await context.params).mapId);
  const { matchId, seasonId, slug } = await requirePublicMap(mapId);
  const meta = publicResource(await readMapArchiveMetadata(mapId, matchId, seasonId, slug));
  return archiveResponse(
    request,
    meta,
    includeBody ? () => readMapArchiveBytes(meta.importId) : undefined,
  );
}

export function GET(request: Request, context: { params: Promise<{ mapId: string }> }) {
  return publicGet(request, () => serveArchive(request, context, true), "heavy");
}

export function HEAD(request: Request, context: { params: Promise<{ mapId: string }> }) {
  return publicGet(request, () => serveArchive(request, context, false), "heavy");
}
