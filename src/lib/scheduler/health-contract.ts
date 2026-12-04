import type { SchedulerJobDefinition } from "./definitions";

export function isScheduledRunHealthy(
  startedAt: Date | null | undefined,
  succeededAt: Date | null | undefined,
  definition: Pick<SchedulerJobDefinition, "staleAfterMs">,
  now: Date,
): boolean {
  if (!startedAt || !succeededAt || succeededAt < startedAt) return false;
  const age = now.getTime() - succeededAt.getTime();
  return age >= 0 && age <= definition.staleAfterMs;
}
