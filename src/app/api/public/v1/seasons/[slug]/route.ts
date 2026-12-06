import { publicGet, json, publicResource } from "@/lib/public-api/http";
import { readSeason, requirePublicSeason } from "@/lib/public-api/directory";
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
    const slug = await readSlug(context);
    return json(publicResource(await readSeason(await requirePublicSeason(slug), slug)));
  });
}
