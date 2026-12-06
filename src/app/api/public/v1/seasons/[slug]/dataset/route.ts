import { datasetResponse, problem, publicGet, publicResource } from "@/lib/public-api/http";
import { readDataset } from "@/lib/public-api/dataset";
import { requirePublicSeason } from "@/lib/public-api/directory";
import { datasetFlight } from "@/lib/public-api/rate-limit";
import { readSlug } from "@/lib/public-api/parameters";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

export function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  return publicGet(
    request,
    async () => {
      const slug = await readSlug(context);
      const seasonId = await requirePublicSeason(slug);
      const flight = datasetFlight(seasonId, async () =>
        publicResource(await readDataset(seasonId, slug)),
      );
      if (!flight)
        return problem(503, "The dataset service is busy. Retry shortly.", { "Retry-After": "5" });
      return datasetResponse(request, await flight);
    },
    "heavy",
  );
}
