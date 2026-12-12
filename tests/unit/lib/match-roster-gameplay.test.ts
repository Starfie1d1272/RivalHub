import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TxDb } from "@/db/client";
import { matchRosterPlayers } from "@/db/schema";
import type { SQL } from "drizzle-orm";
import {
  addMatchGameplayAlternateInTx,
  freezeEffectiveLineupsForStartInTx,
  persistMatchRosterInTx,
  selectMatchGameplaySteamInTx,
} from "@/lib/match-rosters/service";
import { retireSeasonGameplaySteamIdentityInTx } from "@/lib/demo-integration/review";
import { ErrorCode } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  lockMatch: vi.fn(),
  lockIdentity: vi.fn(),
  recordAlias: vi.fn(),
  resolveOwners: vi.fn(),
  retireAlias: vi.fn(),
  hasCrossSeasonDemo: vi.fn(),
}));
vi.mock("@/lib/matches/locking", () => ({ lockCompetitionMatchInTx: mocks.lockMatch }));
vi.mock("@/lib/identity/write-lock", () => ({ lockGameplayIdentityWriteInTx: mocks.lockIdentity }));
vi.mock("@/lib/identity/gameplay-steam", () => ({
  recordGameplaySteamIdentityInTx: mocks.recordAlias,
  retireGameplaySteamIdentityInTx: mocks.retireAlias,
  resolveGameplayUsersBySteam64InTx: mocks.resolveOwners,
}));
vi.mock("@/lib/identity/statistics-invalidation", () => ({
  lockDemoIdentityInvalidationSeasonsInTx: vi.fn(),
  hasConfirmedDemoIdentityOutsideSeasonInTx: mocks.hasCrossSeasonDemo,
}));
vi.mock("@/lib/discipline/service", () => ({ loadActiveSanctionsInTx: async () => new Map() }));
vi.mock("@/lib/audit/write", () => ({ writeAuditInTx: vi.fn() }));

const match = {
  id: "match",
  seasonId: "season",
  entryAId: "entry-a",
  entryBId: "entry-b",
  status: "scheduled",
  ownership: "manual",
  scheduledAt: null,
} as const;
const input = { matchId: match.id, seasonId: match.seasonId, memberId: "a1", actorId: "admin" };
const alternate = "76561198000000099";
const retired = "76561198000000098";
type Match = Parameters<typeof persistMatchRosterInTx>[1]["match"];
const scheduledMatch = match as Match;

function transaction(...selectRows: object[][]) {
  const writes = {
    insert: vi.fn(),
    values: vi.fn(),
    update: vi.fn(),
    set: vi.fn(),
    where: vi.fn(),
    delete: vi.fn(),
  };
  writes.insert.mockReturnValue(writes);
  writes.update.mockReturnValue(writes);
  writes.delete.mockReturnValue(writes);
  writes.set.mockReturnValue(writes);
  const tx = {
    ...writes,
    query: { matchLiveSessions: { findFirst: async () => undefined } },
    select: () => {
      const rows = selectRows.shift();
      if (!rows) throw new Error("Unexpected select");
      return {
        from() {
          return this;
        },
        innerJoin() {
          return this;
        },
        where() {
          return this;
        },
        for() {
          return this;
        },
        then(resolve: (rows: object[]) => unknown) {
          return Promise.resolve(resolve(rows));
        },
      };
    },
  } as unknown as TxDb;
  return { tx, writes };
}

function lineupReads(entry: string, members: { id: string; userId: string }[]) {
  return [
    [{ id: entry }],
    [{ status: "frozen" }],
    [{ id: entry }],
    [{ starterCount: 1, competitionTemplate: "custom" }],
    members,
  ];
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.lockMatch.mockResolvedValue(scheduledMatch);
  mocks.resolveOwners.mockResolvedValue(
    new Map([[alternate, { userId: "player", source: "gameplay_alias" }]]),
  );
});

describe("match roster gameplay accounts", () => {
  it("records a sourced alternate and leaves the match selection to a separate operation", async () => {
    const { tx, writes } = transaction([{ rosterId: "roster", userId: "player" }]);
    mocks.recordAlias.mockResolvedValue({ id: "identity", created: true });
    await addMatchGameplayAlternateInTx(tx, { ...input, steam64: alternate, reason: "替代账号" });
    expect(mocks.recordAlias).toHaveBeenCalledWith(tx, {
      userId: "player",
      steam64: alternate,
      actorId: "admin",
      provenance: "admin_confirmed_alternate",
      sourceCompetitionId: "season",
      reason: "替代账号",
    });
    expect(writes.update).not.toHaveBeenCalled();
  });

  it("switches back to the primary only on the selected match roster row", async () => {
    const { tx, writes } = transaction([{ rosterId: "roster", userId: "player" }]);
    await selectMatchGameplaySteamInTx(tx, { ...input, steam64: null });
    expect(writes.update).toHaveBeenCalledExactlyOnceWith(matchRosterPlayers);
    expect(writes.set).toHaveBeenCalledExactlyOnceWith({ gameplaySteam64: null });
    expect(mocks.resolveOwners).not.toHaveBeenCalled();
    expect(mocks.recordAlias).not.toHaveBeenCalled();
  });

  it.each(["in_progress", "finished"])("freezes a corrected primary during %s", async (status) => {
    mocks.lockMatch.mockResolvedValue({ ...match, status });
    const { tx, writes } = transaction([
      { rosterId: "roster", userId: "player", primary: "76561198000000001" },
    ]);
    await selectMatchGameplaySteamInTx(tx, { ...input, steam64: null });
    expect(writes.set).toHaveBeenCalledWith({ gameplaySteam64: "76561198000000001" });
  });

  it("blocks switching after cancellation", async () => {
    const { tx, writes } = transaction();
    mocks.lockMatch.mockResolvedValue({ ...match, status: "cancelled" });
    await expect(
      selectMatchGameplaySteamInTx(tx, { ...input, steam64: null }),
    ).rejects.toMatchObject({
      code: ErrorCode.MATCH_INVALID_TRANSITION,
    });
    expect(writes.update).not.toHaveBeenCalled();
  });

  it("retains valid selections through a rebuild and drops retired selections", async () => {
    const { tx, writes } = transaction(
      ...lineupReads(match.entryAId, [
        { id: "a1", userId: "player" },
        { id: "a2", userId: "reserve" },
      ]),
      [{ id: "roster", confirmedAt: null, confirmedBy: null }],
      [
        { memberId: "a1", steam64: alternate, userId: "player" },
        { memberId: "a2", steam64: retired, userId: "reserve" },
      ],
    );
    await persistMatchRosterInTx(tx, {
      match: scheduledMatch,
      entryId: match.entryAId,
      submittedBy: null,
      source: "admin_select",
      starterIds: ["a1"],
      substituteIds: ["a2"],
    });
    expect(writes.values).toHaveBeenCalledWith([
      expect.objectContaining({ eventRosterMemberId: "a1", gameplaySteam64: alternate }),
      expect.objectContaining({ eventRosterMemberId: "a2", gameplaySteam64: undefined }),
    ]);
  });

  it("freezes defaults for both teams and excludes rows with an existing selection", async () => {
    const { tx, writes } = transaction(
      [
        { id: "roster-a", entryId: match.entryAId, status: "confirmed" },
        { id: "roster-b", entryId: match.entryBId, status: "confirmed" },
      ],
      [
        {
          eventRosterMemberId: "a1",
          isStarter: true,
          userId: "player",
          gameplaySteam64: alternate,
        },
      ],
      ...lineupReads(match.entryAId, [{ id: "a1", userId: "player" }]),
      [{ eventRosterMemberId: "b1", isStarter: true, userId: "opponent", gameplaySteam64: null }],
      ...lineupReads(match.entryBId, [{ id: "b1", userId: "opponent" }]),
    );
    await freezeEffectiveLineupsForStartInTx(tx, scheduledMatch, new Date(), "admin");
    const dialect = new PgDialect();
    const filters = writes.where.mock.calls.map(([condition]) =>
      dialect.sqlToQuery(condition as SQL),
    );
    expect(filters).toEqual(
      ["roster-a", "roster-b"].map((id) => ({
        sql: '("match_roster_players"."roster_id" = $1 and "match_roster_players"."gameplay_steam64" is null)',
        params: [id],
        typings: ["uuid"],
      })),
    );
    for (const [{ gameplaySteam64 }] of writes.set.mock.calls)
      expect(dialect.sqlToQuery(gameplaySteam64 as SQL).sql).toContain('select "users"."steam64"');
  });
});

describe("pre-match alternate retirement", () => {
  const identity = {
    id: "identity",
    steam64: alternate,
    sourceCompetitionId: "season",
    sourceImportId: null,
    provenance: "admin_confirmed_alternate",
  };
  const retire = {
    identityId: identity.id,
    actorId: "admin",
    seasonId: "season",
    reason: "账号误绑",
  };

  it("allows the source season admin when no other confirmed event uses the alias", async () => {
    mocks.hasCrossSeasonDemo.mockResolvedValue(false);
    mocks.retireAlias.mockResolvedValue({ retired: true });
    const { tx } = transaction([identity], [identity]);
    await expect(retireSeasonGameplaySteamIdentityInTx(tx, retire)).resolves.toEqual({
      retired: true,
    });
    expect(mocks.hasCrossSeasonDemo).toHaveBeenCalledExactlyOnceWith(tx, alternate, "season");
    expect(mocks.retireAlias).toHaveBeenCalledExactlyOnceWith(tx, {
      identityId: "identity",
      actorId: "admin",
      reason: "账号误绑",
    });
  });

  it("requires a platform admin when another confirmed event uses the alias", async () => {
    mocks.hasCrossSeasonDemo.mockResolvedValue(true);
    const restricted = transaction([identity]);
    await expect(
      retireSeasonGameplaySteamIdentityInTx(restricted.tx, retire),
    ).rejects.toMatchObject({ code: ErrorCode.FORBIDDEN });
    expect(mocks.retireAlias).not.toHaveBeenCalled();

    mocks.retireAlias.mockResolvedValue({ retired: true });
    const platform = transaction([identity], [identity]);
    await expect(
      retireSeasonGameplaySteamIdentityInTx(platform.tx, { ...retire, isPlatformAdmin: true }),
    ).resolves.toEqual({ retired: true });
  });
});
