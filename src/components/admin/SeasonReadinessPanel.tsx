import Link from "next/link";

import { Checklist, Panel, StatusPill, type ChecklistItem } from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import type { SeasonReadiness } from "@/lib/seasons/readiness";

/**
 * Derived from current database and configuration facts on every render; the
 * panel disappears once the season leaves draft, so no checklist state is
 * persisted anywhere.
 */
export function SeasonReadinessPanel({ readiness }: { readiness: SeasonReadiness }) {
  const items: ChecklistItem[] = readiness.items.map((item) => ({
    label: item.label,
    detail: item.detail,
    state: item.state,
    action:
      item.href && item.actionLabel ? (
        <Button size="sm" variant="outline" asChild>
          <Link href={item.href as never}>{item.actionLabel}</Link>
        </Button>
      ) : undefined,
  }));

  return (
    <Panel
      label={
        <span className="flex items-center gap-2">
          <span>开赛筹备检查</span>
          <StatusPill
            label={`${readiness.completed}/${readiness.total}`}
            tone={readiness.completed === readiness.total ? "success" : "warn"}
          />
        </span>
      }
      contentClassName="p-0"
    >
      <Checklist items={items} />
    </Panel>
  );
}
