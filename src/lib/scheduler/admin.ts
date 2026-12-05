import "server-only";

import { readAllSchedulerHealth } from "./health";
import { isScheduledRunHealthy } from "./health-contract";
import { SCHEDULER_JOB_DEFINITIONS, type SchedulerJobKey } from "./definitions";

export interface SchedulerHealthView {
  jobKey: SchedulerJobKey;
  label: string;
  status: "normal" | "degraded";
  scheduledStartedAt: string | null;
  scheduledSucceededAt: string | null;
  businessTransitionAt: string | null;
  manualSucceededAt: string | null;
  failureAt: string | null;
}

export async function getSchedulerHealthView(now = new Date()): Promise<SchedulerHealthView[]> {
  const records = await readAllSchedulerHealth();
  const byKey = new Map(records.map((record) => [record.jobKey, record]));
  return SCHEDULER_JOB_DEFINITIONS.map((definition) => {
    const record = byKey.get(definition.key);
    const startedAt = record?.lastPrimaryEndpointStartedAt;
    const succeededAt = record?.lastPrimaryEndpointSucceededAt;
    return {
      jobKey: definition.key,
      label: definition.label,
      status: isScheduledRunHealthy(startedAt, succeededAt, definition, now)
        ? "normal"
        : "degraded",
      scheduledStartedAt: startedAt?.toISOString() ?? null,
      scheduledSucceededAt: succeededAt?.toISOString() ?? null,
      businessTransitionAt: record?.lastBusinessTransitionAt?.toISOString() ?? null,
      manualSucceededAt: record?.lastManualSucceededAt?.toISOString() ?? null,
      failureAt: record?.lastFailureAt?.toISOString() ?? null,
    };
  });
}
