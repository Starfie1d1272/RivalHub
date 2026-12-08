import type { PerformancePlayerSlice, RatioSample } from "@cs2-toolkit/stats";

/** Narrow missing display ratios over canonical cumulative facts. */
export function openingDeathTraded(
  slice: Pick<PerformancePlayerSlice, "trade" | "opening">,
): RatioSample {
  const numerator = slice.trade.tradedOpeningDeaths;
  const denominator = slice.opening.firstDeaths;
  return { numerator, denominator, value: denominator > 0 ? numerator / denominator : null };
}
export function friendlyBlindPerFlash(slice: PerformancePlayerSlice): RatioSample {
  const numerator = slice.utility.teamBlindSeconds;
  const denominator = slice.utility.flashesThrown;
  return { numerator, denominator, value: denominator > 0 ? numerator / denominator : null };
}
