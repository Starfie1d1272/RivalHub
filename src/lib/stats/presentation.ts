import type { RatioSample } from "@cs2-toolkit/stats";
import { getItem, getItemDisplayName, getLatestSnapshot } from "@cs2-toolkit/game-data";
import { formatDisplayValue } from "./display";
import { formatStat } from "./format";
import { STATS_METRICS, type StatsMetricKey } from "./metrics";

export interface StatsRateValue {
  rate: number | null;
  wins?: number;
  opportunities?: number;
  successes?: number;
  attempts?: number;
}

export type StatsRateInput = StatsRateValue | RatioSample;

export function statsRateValueFromSample(sample: RatioSample): StatsRateValue {
  return {
    rate: sample.value,
    wins: sample.numerator,
    opportunities: sample.denominator,
  };
}

const economyLabels = {
  pistol: "手枪",
  eco: "经济局",
  semi: "半起",
  force: "强起",
  full: "全起",
} as const;

const LATEST_GAME_DATA = getLatestSnapshot();

/**
 * Non-item demo damage sources outside Valve's CS2 item catalog.
 * Objective CS2 weapon and item names come from `@cs2-toolkit/game-data`.
 */
const EVENT_WEAPON_LABELS: Readonly<Record<string, string>> = {
  planted_c4: "C4",
  world: "环境",
  worldspawn: "环境",
  trigger_hurt: "环境",
  inferno: "火焰",
};

function resolveWeaponLabel(raw: string, normalizeSpaces: boolean): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = normalizeSpaces
    ? trimmed
        .toLowerCase()
        .replace(/^(weapon_|item_)/, "")
        .replace(/[\s-]+/g, "_")
    : trimmed.toLowerCase().replace(/^(weapon_|item_)/, "");
  if (Object.hasOwn(EVENT_WEAPON_LABELS, normalized)) {
    return EVENT_WEAPON_LABELS[normalized]!;
  }
  const item =
    getItem(LATEST_GAME_DATA, trimmed, "auto") ??
    (normalized !== trimmed ? getItem(LATEST_GAME_DATA, normalized, "auto") : null);
  if (!item) return null;
  const locale =
    item.category === "knife" || item.id === "weapon_molotov" || item.id === "weapon_incgrenade"
      ? "zh-CN"
      : "en";
  return getItemDisplayName(LATEST_GAME_DATA, item.id, "auto", locale);
}

function formatSampleNumber(value: number): string {
  if (Number.isInteger(value))
    return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format(value);
  return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 }).format(value);
}

export function statsRateNumerator(value: StatsRateInput): number | undefined {
  if ("numerator" in value) return value.numerator;
  return value.wins ?? value.successes;
}

export function statsRateDenominator(value: StatsRateInput): number | undefined {
  if ("denominator" in value) return value.denominator;
  return value.opportunities ?? value.attempts;
}

export function statsRateValue(value: StatsRateInput): number | null {
  return "value" in value ? value.value : value.rate;
}

/** Presentation-only Rating bands inferred from reference samples, not an official threshold. */
export function statValueColor(
  metric: "rating" | "difference",
  value: number | null | undefined,
): string | undefined {
  if (value == null || !Number.isFinite(value)) return undefined;
  // PostgreSQL real can put an exact displayed boundary just above or below it.
  const displayed = metric === "rating" ? Number(formatStat("ratingPro", value)) : value;
  const positive = metric === "rating" ? displayed >= 1.05 : displayed > 0;
  const negative = metric === "rating" ? displayed <= 0.95 : displayed < 0;
  return positive
    ? "var(--color-data-positive)"
    : negative
      ? "var(--color-data-negative)"
      : "var(--color-fg)";
}

export function formatStatsMetric(
  metric: StatsMetricKey,
  value: number | null | undefined,
): string {
  return formatDisplayValue(value, STATS_METRICS[metric]);
}

function canonicalRate(value: StatsRateInput): number | null {
  const numerator = statsRateNumerator(value);
  const denominator = statsRateDenominator(value);
  if (
    numerator !== undefined &&
    Number.isFinite(numerator) &&
    denominator !== undefined &&
    Number.isFinite(denominator) &&
    denominator > 0
  ) {
    return numerator / denominator;
  }
  const rate = statsRateValue(value);
  return rate != null && Number.isFinite(rate) ? rate : null;
}

export function formatStatsRate(metric: StatsMetricKey, value: StatsRateInput): string {
  return formatDisplayValue(canonicalRate(value), STATS_METRICS[metric]);
}

export function formatStatsSample(value: StatsRateInput): string {
  const numerator = statsRateNumerator(value);
  const denominator = statsRateDenominator(value);
  return numerator === undefined || denominator === undefined
    ? ""
    : `${formatSampleNumber(numerator)}/${formatSampleNumber(denominator)}`;
}

export function formatStatsDenominator(value: StatsRateInput): string {
  const denominator = statsRateDenominator(value);
  return denominator === undefined ? "" : formatSampleNumber(denominator);
}

export function formatEconomyLabel(economy: keyof typeof economyLabels): string {
  return economyLabels[economy];
}

export function displayWeaponName(value: string): string {
  return (
    resolveWeaponLabel(value, true) ??
    value.trim().replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

/** Event labels never fall back to unreviewed exporter identifiers. */
export function displayRecordWeapon(value: string): string {
  return resolveWeaponLabel(value, false) ?? "其他武器";
}
