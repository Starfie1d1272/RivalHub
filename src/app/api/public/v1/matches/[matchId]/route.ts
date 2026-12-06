import { publicGet, json, publicResource } from "@/lib/public-api/http";
import { readMatch, requirePublicMatch } from "@/lib/public-api/matches";
import { readId } from "@/lib/public-api/parameters";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

export function GET(request: Request, context: { params: Promise<{ matchId: string }> }) {
  return publicGet(request, async () => {
    const matchId = readId((await context.params).matchId);
    const { seasonId, slug } = await requirePublicMatch(matchId);
    return json(publicResource(await readMatch(matchId, seasonId, slug)));
  });
}
