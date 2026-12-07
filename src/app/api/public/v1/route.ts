import { connection } from "next/server";
import { json, publicGet } from "@/lib/public-api/http";
import { apiRoot } from "@/lib/public-api/schemas";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

export async function GET(request: Request) {
  await connection();
  return publicGet(
    request,
    () =>
      json(
        apiRoot.parse({
          name: "RivalHub Public Data API",
          apiVersion: "v1",
          links: {
            meta: "/api/public/v1/meta",
            seasons: "/api/public/v1/seasons",
            openapi: "/api/public/v1/openapi.json",
            guide: "/llms.txt",
            catalog: "/.well-known/api-catalog",
          },
        }),
        "public, max-age=300",
      ),
    "contract",
  );
}
