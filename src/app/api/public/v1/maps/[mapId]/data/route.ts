import { publicGet, json, publicResource } from "@/lib/public-api/http";
import { readMapData, requirePublicMap } from "@/lib/public-api/matches";
import { readId } from "@/lib/public-api/parameters";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

export function GET(request: Request, context: { params: Promise<{ mapId: string }> }) {
  return publicGet(
    request,
    async () => {
      const mapId = readId((await context.params).mapId);
      const { matchId, seasonId, slug } = await requirePublicMap(mapId);
      return json(publicResource(await readMapData(mapId, matchId, seasonId, slug)));
    },
    "heavy",
  );
}
