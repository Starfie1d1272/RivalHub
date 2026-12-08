import { publicGet, json } from "@/lib/public-api/http";
import { publicApiInstance } from "@/lib/public-api/instance";
import { meta } from "@/lib/public-api/schemas";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

export function GET(request: Request) {
  return publicGet(request, async () =>
    json(
      meta.parse({
        ...(await publicApiInstance()),
        apiVersion: "v1",
        capabilities: ["directory", "stats", "mapEvidence", "mapArchive"],
      }),
    ),
  );
}
