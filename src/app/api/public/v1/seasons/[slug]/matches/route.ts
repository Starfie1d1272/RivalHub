import { publicGet, json } from "@/lib/public-api/http";
import {
  parseQuery,
  readMatches,
  requirePublicSeason,
  requireStage,
} from "@/lib/public-api/directory";
import { matchQuery, schemas } from "@/lib/public-api/schemas";
import { readSlug } from "@/lib/public-api/parameters";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

export function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  return publicGet(request, async () => {
    const query = parseQuery(request, matchQuery);
    const slug = await readSlug(context);
    const seasonId = await requirePublicSeason(slug);
    await requireStage(seasonId, slug, query.stage);
    return json(schemas.Matches.parse(await readMatches(seasonId, slug, query)));
  });
}
