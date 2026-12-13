import "server-only";
import { and, desc, eq } from "drizzle-orm";
import type { TxDb } from "@/db/client";
import { matchLiveSessions, matchRosterPlayers } from "@/db/schema";
import { writeAuditInTx } from "@/lib/audit/write";
import { getDisplayName } from "@/lib/identity/display-name";
import { resolveGameplayUsersBySteam64InTx } from "@/lib/identity/gameplay-steam";
import { invalidateLiveSnapshot } from "@/lib/runtime/live-snapshots";
import { loadEffectiveMatchRoster, type EffectiveMatchRosterPlayer } from "./effective";

export function lineupDifference(
  players: readonly EffectiveMatchRosterPlayer[],
  observed: readonly string[],
) {
  const starters = players.filter((player) => player.isStarter);
  return {
    missing: starters
      .filter((player) => !player.steam64 || !observed.includes(player.steam64))
      .map((player) => ({
        name: getDisplayName(player),
        userId: player.userId,
        steam64: player.steam64,
      })),
    unexpected: observed.filter((id) => !starters.some((player) => player.steam64 === id)),
    duplicated: [...new Set(observed.filter((id, index) => observed.indexOf(id) !== index))],
  };
}

export async function resolveObservedLineupInTx(
  tx: TxDb,
  matchId: string,
  observed: readonly string[],
) {
  const roster = await loadEffectiveMatchRoster(tx, [matchId]);
  const complete = observed.length === 10 && new Set(observed).size === 10;
  const owners = await resolveGameplayUsersBySteam64InTx(tx, complete ? observed : []);
  const starters = roster.filter((player) => player.isStarter);
  const byUser = new Map(starters.map((player) => [player.userId, player]));
  const accounts = new Map<string, EffectiveMatchRosterPlayer>();
  for (const steam64 of observed) {
    const owner = owners.get(steam64);
    const player = owner && byUser.get(owner.userId);
    if (player) {
      accounts.set(steam64, player);
      byUser.delete(player.userId);
    }
  }
  const valid = starters.length === 10 && accounts.size === 10;
  return { roster, complete, owners, accounts, valid };
}

export async function setRosterAccountInTx(
  tx: TxDb,
  input: {
    seasonId: string;
    actorId: string;
    matchId: string;
    rosterId: string;
    userId: string;
    memberId: string;
    steam64: string | null;
  },
) {
  await tx
    .update(matchRosterPlayers)
    .set({ gameplaySteam64: input.steam64 })
    .where(
      and(
        eq(matchRosterPlayers.rosterId, input.rosterId),
        eq(matchRosterPlayers.eventRosterMemberId, input.memberId),
      ),
    );
  await writeAuditInTx(tx, {
    seasonId: input.seasonId,
    actorId: input.actorId,
    action: "match.roster.gameplay_steam.select",
    targetId: input.rosterId,
    meta: { matchId: input.matchId, userId: input.userId, gameplaySteam64: input.steam64 },
  });
  invalidateLiveSnapshot(input.matchId);
}

// The identity gate and match row are already locked. Never align a partial match.
export async function alignObservedAccountsInTx(
  tx: TxDb,
  lineup: Awaited<ReturnType<typeof resolveObservedLineupInTx>>,
  seasonId: string,
  actorId: string,
) {
  if (!lineup.valid) return;
  for (const [steam64, player] of lineup.accounts) {
    if (player.steam64 === steam64) continue;
    await setRosterAccountInTx(tx, {
      seasonId,
      actorId,
      matchId: player.matchId,
      rosterId: player.rosterId,
      userId: player.userId,
      memberId: player.eventRosterMemberId,
      steam64,
    });
  }
}

export async function recheckPendingLineupInTx(tx: TxDb, matchId: string) {
  const session = await tx.query.matchLiveSessions.findFirst({
    where: eq(matchLiveSessions.matchId, matchId),
    orderBy: [desc(matchLiveSessions.authorityRevision)],
    columns: { id: true, observedLineupSteam64: true },
  });
  if (!session?.observedLineupSteam64) return;
  const lineup = await resolveObservedLineupInTx(tx, matchId, session.observedLineupSteam64);
  if (!lineup.valid || [...lineup.accounts].some(([id, player]) => player.steam64 !== id)) return;
  await tx
    .update(matchLiveSessions)
    .set({ lineupHealth: "healthy", observedLineupSteam64: null })
    .where(eq(matchLiveSessions.id, session.id));
  invalidateLiveSnapshot(matchId);
}
