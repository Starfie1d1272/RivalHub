"use client";

import type { Reference } from "@rivalhub/prism";

export function PrismReferenceSwitch({
  reference,
  setReference,
}: {
  reference: Reference;
  setReference: (value: Reference) => void;
}) {
  return (
    <div
      role="group"
      aria-label="PRISM 参照池"
      className="inline-flex rounded-sm border border-[var(--color-border)]"
    >
      {(["NJU", "PRO"] as const).map((pool) => (
        <button
          key={pool}
          type="button"
          aria-pressed={pool === reference}
          onClick={() => setReference(pool)}
          className="min-h-8 cursor-pointer px-3 font-medium aria-pressed:bg-[var(--color-accent)] aria-pressed:text-[var(--color-bg)]"
        >
          {pool}
        </button>
      ))}
    </div>
  );
}
