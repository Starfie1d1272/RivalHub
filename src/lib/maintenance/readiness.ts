import "server-only";

import { and, count, eq, gt, isNotNull, isNull, lte, ne, or } from "drizzle-orm";

import { db } from "@/db/client";
import { matches, matchLiveSessions, matchVetoSessions } from "@/db/schema";
import { readSchedulerInFlightJobKeys } from "@/lib/scheduler/runtime";

import { isMaintenanceLockActive } from "./protocol";
import { readInFlightMatchAdmissions } from "./guard";

/** A scheduled official match inside this window still blocks a maintenance window. */
export const UPCOMING_MATCH_WINDOW_MINUTES = 60;

export interface MaintenanceReadiness {
  maintenanceLockActive: boolean;
  inProgressMatches: number;
  activeVetoSessions: number;
  upcomingMatches: number;
  activeLiveSessions: number;
  inFlightSchedulerJobs: number;
  /** Start / BP transactions that already passed the lock check in this process. */
  inFlightMatchAdmissions: number;
  /** No official match, BP, imminent kickoff or live session blocks a window. */
  ready: boolean;
  /** `ready` and no scheduler or admission work is still in flight. */
  drained: boolean;
}

/**
 * Read-only admission facts for the host maintenance worker. It never mutates
 * state, so an upgrade script can call it before taking the maintenance lock
 * and again after draining in-flight work.
 */
export async function readMaintenanceReadiness(
  now: Date = new Date(),
): Promise<MaintenanceReadiness> {
  const officialMatch = or(isNull(matches.stage), ne(matches.stage, "test"));
  const upcomingDeadline = new Date(now.getTime() + UPCOMING_MATCH_WINDOW_MINUTES * 60_000);

  // In-flight counters are read before the database so `drained` can only ever
  // report work that had already committed by the time the counts were taken.
  const inFlightSchedulerJobs = readSchedulerInFlightJobKeys().length;
  const inFlightMatchAdmissions = readInFlightMatchAdmissions();

  const [[inProgress], [activeVeto], [upcoming], [activeLive]] = await Promise.all([
    db
      .select({ value: count() })
      .from(matches)
      .where(and(eq(matches.status, "in_progress"), officialMatch)),
    db
      .select({ value: count() })
      .from(matchVetoSessions)
      .where(and(isNotNull(matchVetoSessions.startedAt), isNull(matchVetoSessions.completedAt))),
    db
      .select({ value: count() })
      .from(matches)
      .where(
        and(
          eq(matches.status, "scheduled"),
          officialMatch,
          gt(matches.scheduledAt, now),
          lte(matches.scheduledAt, upcomingDeadline),
        ),
      ),
    db
      .select({ value: count() })
      .from(matchLiveSessions)
      .where(and(isNull(matchLiveSessions.closedAt), gt(matchLiveSessions.leaseExpiresAt, now))),
  ]);

  const inProgressMatches = inProgress?.value ?? 0;
  const activeVetoSessions = activeVeto?.value ?? 0;
  const upcomingMatches = upcoming?.value ?? 0;
  const activeLiveSessions = activeLive?.value ?? 0;

  const ready =
    inProgressMatches === 0 &&
    activeVetoSessions === 0 &&
    upcomingMatches === 0 &&
    activeLiveSessions === 0;

  return {
    maintenanceLockActive: isMaintenanceLockActive(),
    inProgressMatches,
    activeVetoSessions,
    upcomingMatches,
    activeLiveSessions,
    inFlightSchedulerJobs,
    inFlightMatchAdmissions,
    ready,
    drained: ready && inFlightSchedulerJobs === 0 && inFlightMatchAdmissions === 0,
  };
}
