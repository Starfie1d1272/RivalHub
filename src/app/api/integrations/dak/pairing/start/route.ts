import { runtimePublicValue } from "@/lib/runtime/public-config";
import { pairingStartRetryAfter } from "@/lib/integrations/pairing-security";
import { startDakPairing } from "@/lib/demo-integration/pairing";
import {
  withIntegrationRequest,
  integrationJson,
  integrationOptions,
} from "@/lib/demo-integration/http";

export async function OPTIONS(request: Request): Promise<Response> {
  return integrationOptions(request);
}

export async function POST(request: Request): Promise<Response> {
  return withIntegrationRequest(
    request,
    "/api/integrations/dak/pairing/start",
    "pairing.start",
    async (diagnostics) => {
      const origin = runtimePublicValue("NEXT_PUBLIC_APP_URL") ?? new URL(request.url).origin;
      const retryAfter = pairingStartRetryAfter();
      if (retryAfter !== null)
        return integrationJson(
          request,
          { error: { code: "RATE_LIMITED", message: "配对请求过于频繁，请稍后重试。" } },
          {
            status: 429,
            headers: { "Retry-After": String(retryAfter) },
          },
        );
      diagnostics.phase = "domain";
      return integrationJson(request, await startDakPairing(origin), { status: 201 });
    },
  );
}
