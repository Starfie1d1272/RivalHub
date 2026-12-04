import { requireApplicationOrigin } from "@/lib/runtime/public-config";
import { NextRequest, NextResponse } from "next/server";
import { safeLocalRedirect } from "@/lib/auth/redirect";
import { isSecondaryEmailOtpType } from "@/lib/auth/secondary-email-otp";
import { safeRegistrationReturnPath } from "@/lib/registrations/return-path";
import { withRouteObservability } from "@/lib/observability/route";

export async function GET(request: NextRequest) {
  return withRouteObservability(request, "/auth/callback", async () => {
    const applicationOrigin = requireApplicationOrigin();
    const url = new URL(request.url);
    const flow = callbackFlow(url);
    const tokenHash = url.searchParams.get("token_hash");
    if (!flow || !tokenHash) {
      return confirmationFailure(applicationOrigin);
    }
    const confirmationUrl = new URL("/auth/confirmation", applicationOrigin);
    confirmationUrl.searchParams.set("flow", flow);
    confirmationUrl.searchParams.set("token_hash", tokenHash);
    const next = safeLocalRedirect(url.searchParams.get("next"), "");
    if (next) confirmationUrl.searchParams.set("next", next);
    if (flow === "link_identity") {
      const requestId = url.searchParams.get("request");
      const state = url.searchParams.get("state");
      const otpType = url.searchParams.get("type");
      if (!requestId || !state || !isSecondaryEmailOtpType(otpType))
        return confirmationFailure(applicationOrigin);
      confirmationUrl.searchParams.set("request", requestId);
      confirmationUrl.searchParams.set("state", state);
      confirmationUrl.searchParams.set("type", otpType);
      const returnTo = safeRegistrationReturnPath(url.searchParams.get("returnTo"));
      if (returnTo) confirmationUrl.searchParams.set("returnTo", returnTo);
    }
    return NextResponse.redirect(confirmationUrl);
  });
}

function confirmationFailure(applicationOrigin: string): NextResponse {
  return NextResponse.redirect(new URL("/auth/confirmation", applicationOrigin));
}

function callbackFlow(url: URL): "signup" | "reverify" | "link_identity" | null {
  const queryFlow = url.searchParams.get("flow");
  if (queryFlow === "signup" || queryFlow === "reverify" || queryFlow === "link_identity")
    return queryFlow;
  const pathFlow = url.pathname.split("/").at(-1);
  return pathFlow === "signup" || pathFlow === "reverify" || pathFlow === "link_identity"
    ? pathFlow
    : null;
}
