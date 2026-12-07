import { connection } from "next/server";
import { API_CATALOG_CONTENT_TYPE, buildApiCatalog } from "@/lib/public-api/discovery";
import { publicGet } from "@/lib/public-api/http";
import { requireApplicationOrigin } from "@/lib/runtime/public-config";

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
    () => {
      const origin = requireApplicationOrigin();
      return new Response(JSON.stringify(buildApiCatalog(origin)), {
        headers: {
          "Content-Type": API_CATALOG_CONTENT_TYPE,
          "Cache-Control": "public, max-age=300",
          "Access-Control-Allow-Origin": "*",
          Link: `<${origin}/.well-known/api-catalog>; rel="api-catalog"`,
        },
      });
    },
    "contract",
  );
}
