"use client";
import React from "react";
import type { RatioSample } from "@cs2-toolkit/stats";

function pct(sample: RatioSample | null | undefined) {
  return sample?.value === null || sample?.value === undefined
    ? null
    : Math.max(0, Math.min(100, sample.value * 100));
}

export function StatsSideSplit({
  ct,
  t,
  compact = false,
}: {
  ct: RatioSample | null | undefined;
  t: RatioSample | null | undefined;
  compact?: boolean;
}) {
  const ctPct = pct(ct);
  const tPct = pct(t);
  if (ctPct === null || tPct === null) return <span className="text-[var(--color-fg-dim)]">—</span>;

  return (
    <div
      className={compact ? "min-w-[156px]" : "w-full max-w-[240px]"}
      aria-label={`CT ${ctPct.toFixed(1)}%, T ${tPct.toFixed(1)}%`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-medium tabular-nums">
        <span className="text-[var(--color-accent-b)]">CT {ctPct.toFixed(1)}%</span>
        <span className="text-[var(--color-accent)]">{tPct.toFixed(1)}% T</span>
      </div>
      <div className="mt-1.5 flex h-1 overflow-hidden bg-[var(--color-border)]">
        <span className="h-full bg-[var(--color-accent-b)]" style={{ width: `${ctPct}%` }} />
        <span className="h-full bg-[var(--color-accent)]" style={{ width: `${tPct}%` }} />
      </div>
    </div>
  );
}
