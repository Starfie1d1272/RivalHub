import { publicGet, json } from "@/lib/public-api/http";
import { readSeasons } from "@/lib/public-api/directory";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

export function GET(request: Request) {
  return publicGet(request, async () => json(await readSeasons()));
}
