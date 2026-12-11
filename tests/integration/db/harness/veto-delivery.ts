import { deliverMatchProjectionInvalidations } from "@/lib/matches/projection-invalidation/delivery";

/** Route-mode post-commit fan-out, as the webhook transports call it. */
export async function deliverFixtureInvalidation(matchId: string) {
  return deliverMatchProjectionInvalidations("route", [matchId]);
}
