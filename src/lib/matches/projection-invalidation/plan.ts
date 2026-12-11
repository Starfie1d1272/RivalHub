import { publicBetTag } from "@/lib/cache/tags";
import { expirePublicTag, revalidateMatchPaths } from "@/lib/revalidation";

/** Conservative for unknown or historical facts, preserving warm statistics otherwise. */
export function planMatchProjectionInvalidation(
  context: { seasonId: string; matchStatus: string },
  facts?: readonly string[],
  forceStatistics = false,
) {
  const nonHistorical =
    (context.matchStatus === "scheduled" || context.matchStatus === "in_progress") &&
    Array.isArray(facts) &&
    facts.length > 0 &&
    facts.every((fact) => ["lineups", "appeals", "veto_step"].includes(fact));
  return {
    statistics: !nonHistorical || forceStatistics,
    immediateTag: publicBetTag(context.seasonId),
  };
}

export function revalidateMatchProjectionPaths(
  context: { slug: string; seasonId: string; matchId: string; matchStatus: string },
  receipt: { changed: boolean; affectedFacts?: readonly string[] },
  options: { mode?: "action" | "route"; statistics?: boolean } = {},
): void {
  if (!receipt.changed) return;
  const mode = options.mode ?? "action";
  const plan = planMatchProjectionInvalidation(
    context,
    receipt.affectedFacts,
    options.statistics === true,
  );
  revalidateMatchPaths(context.slug, context.matchId, {
    mode,
    statisticsReason: receipt.affectedFacts?.includes("statistics") ? "scoreboard" : "veto",
    statistics: plan.statistics
      ? { seasonId: context.seasonId, matchId: context.matchId }
      : undefined,
  });
  expirePublicTag(plan.immediateTag, mode);
}
