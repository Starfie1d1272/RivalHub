import type { PerformancePlayerSlice } from "@cs2-toolkit/stats";

/** Narrow missing display ratios over canonical cumulative facts. */
export function openingDeathTraded(slice: Pick<PerformancePlayerSlice, "trade" | "opening">) {
  const successes = slice.trade.tradedOpeningDeaths;
  const attempts = slice.opening.firstDeaths;
  return { successes, attempts, rate: attempts > 0 ? successes / attempts : null };
}
export function friendlyBlindPerFlash(slice: PerformancePlayerSlice) {
  const successes = slice.utility.teamBlindSeconds;
  const attempts = slice.utility.flashesThrown;
  return { successes, attempts, rate: attempts > 0 ? successes / attempts : null };
}
