import type { RatioSample } from "@cs2-toolkit/stats";
import { getItem, getItemDisplayName, getLatestSnapshot } from "@cs2-toolkit/game-data";
import { formatDisplayValue } from "./display";
import { formatStat } from "./format";
import { STATS_METRICS, type StatsMetricKey } from "./metrics";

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

function canonicalRate(sample: RatioSample): number | null {
  if (
    Number.isFinite(sample.numerator) &&
    Number.isFinite(sample.denominator) &&
    sample.denominator > 0
  ) {
    return sample.numerator / sample.denominator;
  }
  return sample.value != null && Number.isFinite(sample.value) ? sample.value : null;
}

export function formatStatsRate(metric: StatsMetricKey, sample: RatioSample): string {
  return formatDisplayValue(canonicalRate(sample), STATS_METRICS[metric]);
}

export function formatStatsSample(sample: RatioSample): string {
  return `${formatSampleNumber(sample.numerator)}/${formatSampleNumber(sample.denominator)}`;
}

export function formatStatsDenominator(sample: RatioSample): string {
  return formatSampleNumber(sample.denominator);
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
