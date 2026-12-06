import { connection } from "next/server";
import { publicGet, json } from "@/lib/public-api/http";
import { buildOpenApi } from "@/lib/public-api/openapi";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

export async function GET(request: Request) {
  await connection();
  return publicGet(request, () => json(buildOpenApi(), "public, max-age=3600"), "contract");
}
