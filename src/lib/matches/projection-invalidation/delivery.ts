import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { matches, seasons } from "@/db/schema";
import { revalidateMatchProjectionPaths } from "./plan";

/** Post-commit fan-out for the matches a writer changed; a failed batch throws for the caller to surface. */
export async function deliverMatchProjectionInvalidations(
  mode: "action" | "route",
  matchIds: readonly string[],
  affectedFacts?: readonly string[],
) {
  if (!matchIds.length) return { processed: 0 };
  const rows = await db
    .select({
      matchId: matches.id,
      slug: seasons.slug,
      seasonId: seasons.id,
      matchStatus: matches.status,
    })
    .from(matches)
    .innerJoin(seasons, eq(seasons.id, matches.seasonId))
    .where(inArray(matches.id, [...matchIds]));
  let firstFailure: unknown;
  let failed = false;
  for (const row of rows) {
    try {
      revalidateMatchProjectionPaths(row, { changed: true, affectedFacts }, { mode });
    } catch (error) {
      firstFailure ??= error;
      failed = true;
    }
  }
  if (failed) throw firstFailure;
  return { processed: rows.length };
}
