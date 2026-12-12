import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { Pool } from "pg";
import { expect, it, vi } from "vitest";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { seedFixture } from "./harness/mizar";

const auth = vi.hoisted(() => ({ userId: "", role: "user" }));
vi.mock("@/lib/auth/session", () => ({ requireSeasonAdmin: async () => auth }));
import {
  claimMizarSource,
  readMizarSourceStatus,
  recoverLegacyMizarClaim,
  recoverMizarClaim,
  releaseMizarSource,
} from "@/lib/mizar/source";
import { closeCompletedSource, listSourceSessions } from "@/lib/mizar/source-management";
import { loadMizarMatchDocument } from "@/lib/mizar/context";

it("publishes a selected account under the same player ID and freezes the lineup across profile changes", async () => {
  const f = await seedFixture({ matchStatus: "scheduled", freezeEventRoster: true });
  const { testSteam64 } = await import("./harness/database");
  const { lockCompetitionMatchInTx } = await import("@/lib/matches/locking");
  const { applyMatchStatusTransitionInTx } = await import("@/lib/matches/lifecycle");
  const { changePrimarySteam64InTx } = await import("@/lib/identity/gameplay-steam");
  const { addMatchGameplayAlternateInTx, persistMatchRosterInTx, selectMatchGameplaySteamInTx } =
    await import("@/lib/match-rosters/service");
  const { resolveObservedLineupInTx } = await import("@/lib/match-rosters/observed");
  const members = await db
    .select({ id: schema.eventRosterMembers.id, userId: schema.eventRosterMembers.userId })
    .from(schema.eventRosterMembers)
    .innerJoin(
      schema.eventRosters,
      eq(schema.eventRosters.id, schema.eventRosterMembers.eventRosterId),
    )
    .where(eq(schema.eventRosters.entryId, f.entryAId));
  const userId = f.fixtureUserIds[0]!;
  const defaultPlayerId = f.fixtureUserIds[1]!;
  const scope = {
    matchId: f.matchId,
    seasonId: f.seasonId,
    memberId: members.find((row) => row.userId === userId)!.id,
    actorId: userId,
  };
  const alternate = testSteam64(randomUUID());

  const readPlayers = async () =>
    (await loadMizarMatchDocument(f.matchId, f.seasonId)).entrants.a.roster.players;
  expect(await readPlayers()).toContainEqual(
    expect.objectContaining({ playerId: userId, steam64: f.steam64[0] }),
  );
  await db.transaction((tx) =>
    addMatchGameplayAlternateInTx(tx, { ...scope, steam64: alternate, reason: "临场设备替代账号" }),
  );
  expect(
    await db.query.userGameplaySteamIds.findFirst({
      where: eq(schema.userGameplaySteamIds.steam64, alternate),
    }),
  ).toMatchObject({
    userId,
    sourceCompetitionId: f.seasonId,
    sourceImportId: null,
    provenance: "admin_confirmed_alternate",
  });
  expect(await readPlayers()).toContainEqual(
    expect.objectContaining({ playerId: userId, steam64: f.steam64[0] }),
  );
  await db.transaction((tx) => selectMatchGameplaySteamInTx(tx, { ...scope, steam64: alternate }));
  await db.transaction(async (tx) => {
    const match = await lockCompetitionMatchInTx(tx, f.matchId);
    await persistMatchRosterInTx(tx, {
      match,
      entryId: f.entryAId,
      source: "admin_select",
      submittedBy: null,
      actorId: userId,
      starterIds: members.map((row) => row.id).reverse(),
    });
    expect(
      (await resolveObservedLineupInTx(tx, match.id, [alternate, ...f.steam64.slice(1)])).valid,
    ).toBe(true);
    expect((await resolveObservedLineupInTx(tx, match.id, f.steam64)).valid).toBe(true);
    expect(
      (await resolveObservedLineupInTx(tx, match.id, [alternate, ...f.steam64.slice(0, 9)])).valid,
    ).toBe(false);
  });
  expect(await readPlayers()).toContainEqual(
    expect.objectContaining({ playerId: userId, steam64: alternate }),
  );

  await db.transaction((tx) =>
    applyMatchStatusTransitionInTx(tx, {
      matchId: f.matchId,
      actorId: userId,
      nextStatus: "in_progress",
    }),
  );
  await db.transaction((tx) =>
    changePrimarySteam64InTx(tx, {
      userId: defaultPlayerId,
      actorId: defaultPlayerId,
      nextSteam64: testSteam64(randomUUID()),
    }),
  );
  expect(await readPlayers()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ playerId: userId, steam64: alternate }),
      expect.objectContaining({ playerId: defaultPlayerId, steam64: f.steam64[1] }),
    ]),
  );
  await db.transaction((tx) => selectMatchGameplaySteamInTx(tx, { ...scope, steam64: null }));
  expect(await readPlayers()).toContainEqual(
    expect.objectContaining({ playerId: userId, steam64: f.steam64[0] }),
  );
});

it("repairs a live claim by account selection or a fresh complete claim without rearming results", async () => {
  const f = await seedFixture();
  const { testSteam64 } = await import("./harness/database");
  const { loadEffectiveMatchRoster } = await import("@/lib/match-rosters/effective");
  const { addMatchGameplayAlternateInTx, selectMatchGameplaySteamInTx } =
    await import("@/lib/match-rosters/service");
  const alternate = testSteam64(randomUUID());
  const player = (await loadEffectiveMatchRoster(db, [f.matchId])).find(
    (row) => row.steam64 === f.steam64[0],
  )!;
  const scope = {
    matchId: f.matchId,
    seasonId: f.seasonId,
    memberId: player.eventRosterMemberId,
    actorId: player.userId,
  };
  const claim = async (steam64: string) =>
    claimMizarSource(f.installationId, f.seasonId, {
      matchId: f.matchId,
      producerInstanceId: f.producerInstanceId,
      liveSessionId: f.liveSessionId,
      programSourceGeneration: 0,
      mapEpoch: 1,
      allowLineupMismatch: true,
      contextRevision: (await loadMizarMatchDocument(f.matchId, f.seasonId)).revision,
      lineupSteam64: [steam64, ...f.steam64.slice(1)],
    });
  const session = () =>
    db.query.matchLiveSessions.findFirst({ where: eq(schema.matchLiveSessions.id, f.sessionId) });
  await claim(alternate);
  expect(await session()).toMatchObject({
    lineupHealth: "review_required",
    observedLineupSteam64: [alternate, ...f.steam64.slice(1)],
  });
  await db.transaction((tx) =>
    addMatchGameplayAlternateInTx(tx, { ...scope, steam64: alternate, reason: "临场核对" }),
  );
  await db.transaction((tx) => selectMatchGameplaySteamInTx(tx, { ...scope, steam64: alternate }));
  expect(await session()).toMatchObject({
    lineupHealth: "healthy",
    observedLineupSteam64: null,
    autoCanonicalizationArmed: false,
  });
  await claim(testSteam64(randomUUID()));
  expect(await session()).toMatchObject({ lineupHealth: "review_required" });
  await claim(f.steam64[0]!);
  expect(await session()).toMatchObject({
    lineupHealth: "healthy",
    observedLineupSteam64: null,
    autoCanonicalizationArmed: false,
  });
  expect(await loadEffectiveMatchRoster(db, [f.matchId])).toContainEqual(
    expect.objectContaining({ userId: player.userId, gameplaySteam64: f.steam64[0] }),
  );
});

it("reads a consistent receipt summary when the first receipt commits during the report", async () => {
  const f = await seedFixture();
  auth.userId = f.fixtureUserIds[0]!;
  const pool = (db as typeof db & { $client: Pool }).$client;
  const writer = await pool.connect();
  const original = pool.query;
  let injected = false;
  pool.query = ((...args: unknown[]) => {
    const query = args[0];
    const text = typeof query === "string" ? query : (query as { text?: string })?.text;
    const result = Reflect.apply(original, pool, args);
    if (!injected && text?.includes('from "mizar_reliable_receipts"')) {
      injected = true;
      // Commit after the first receipt SELECT's snapshot, before its result is
      // returned to the report. A second SELECT would observe different facts.
      return Promise.resolve(result).then(async (value) => {
        await writer.query(
          "INSERT INTO mizar_reliable_receipts(session_id,idempotency_key,event_hash,kind,outcome) VALUES($1,$2,'fixture','map_player_snapshot','observed')",
          [f.sessionId, randomUUID()],
        );
        return value;
      });
    }
    return result;
  }) as typeof pool.query;
  try {
    const report = await listSourceSessions(f.seasonId);
    const row = report.rows.find((item) => item.sessionId === f.sessionId)!;
    expect(injected).toBe(true);
    expect(row.receiptCount).toBe(0);
    expect(row.latestReceipt).toBeNull();
  } finally {
    pool.query = original;
    writer.release();
  }
  const updated = (await listSourceSessions(f.seasonId)).rows.find(
    (item) => item.sessionId === f.sessionId,
  )!;
  expect(updated.receiptCount).toBe(1);
  expect(updated.latestReceipt).toMatchObject({ kind: "map_player_snapshot", outcome: "observed" });
  await db.insert(schema.mizarReliableReceipts).values({
    sessionId: f.sessionId,
    idempotencyKey: randomUUID(),
    eventHash: "fixture",
    kind: "series_ended",
    outcome: "consistent",
    acceptedAt: new Date(Date.now() + 60_000),
  });
  const multiple = (await listSourceSessions(f.seasonId)).rows.find(
    (item) => item.sessionId === f.sessionId,
  )!;
  expect(multiple.receiptCount).toBe(2);
  expect(multiple.latestReceipt).toMatchObject({ kind: "series_ended", outcome: "consistent" });
});

it("resolves only exact installation intents, including ambiguous and finished sources", async () => {
  const f = await seedFixture();
  const key = {
    matchId: f.matchId,
    producerInstanceId: f.producerInstanceId,
    liveSessionId: f.liveSessionId,
  };
  expect(await readMizarSourceStatus(f.installationBId, f.seasonId, key)).toEqual({
    status: "not_found",
  });
  await expect(readMizarSourceStatus(f.installationId, randomUUID(), key)).rejects.toThrow();
  await db
    .update(schema.matches)
    .set({ status: "finished", completedAt: new Date(), scoreA: 2, scoreB: 0 })
    .where(eq(schema.matches.id, f.matchId));
  expect(await readMizarSourceStatus(f.installationId, f.seasonId, key)).toMatchObject({
    status: "found",
    source: {
      sessionId: f.sessionId,
      state: "open",
      matchStatus: "finished",
      authorityRevision: 1,
    },
  });
  await releaseMizarSource(f.installationId, f.seasonId, key, 1);
  await releaseMizarSource(f.installationId, f.seasonId, key, 1);
  await db.insert(schema.matchLiveSessions).values({
    ...key,
    installationId: f.installationId,
    authorityRevision: 2,
    contextRevision: f.contextRevision,
    programSourceGeneration: 0,
    mapEpoch: 0,
  });
  expect(await readMizarSourceStatus(f.installationId, f.seasonId, key)).toEqual({
    status: "ambiguous",
  });
  expect(
    await readMizarSourceStatus(f.installationId, f.seasonId, { ...key, authorityRevision: 1 }),
  ).toMatchObject({ status: "found", source: { state: "closed", closeReason: "released" } });
  await releaseMizarSource(f.installationId, f.seasonId, key, 1);
  await db
    .update(schema.matchLiveSessions)
    .set({ closeReason: "handover" })
    .where(eq(schema.matchLiveSessions.id, f.sessionId));
  await expect(releaseMizarSource(f.installationId, f.seasonId, key, 1)).rejects.toThrow();
  await expect(releaseMizarSource(f.installationBId, f.seasonId, key, 1)).rejects.toThrow();
  expect(
    (
      await db
        .select()
        .from(schema.matchLiveSessions)
        .where(
          and(
            eq(schema.matchLiveSessions.matchId, f.matchId),
            eq(schema.matchLiveSessions.authorityRevision, 2),
          ),
        )
    )[0].closedAt,
  ).toBeNull();
});

it("recovers a committed claim and fences an unreceived claim under the same lock", async () => {
  const f = await seedFixture();
  const claim = {
    matchId: f.matchId,
    producerInstanceId: f.producerInstanceId,
    liveSessionId: f.liveSessionId,
    programSourceGeneration: 0,
    mapEpoch: 0,
    contextRevision: (await loadMizarMatchDocument(f.matchId, f.seasonId)).revision,
    lineupSteam64: f.steam64,
  };
  const committed = { ...claim, claimRequestId: randomUUID() };
  const recover = (request: typeof committed, installationId = f.installationId) =>
    recoverMizarClaim(installationId, f.seasonId, {
      matchId: request.matchId,
      producerInstanceId: request.producerInstanceId,
      liveSessionId: request.liveSessionId,
      claimRequestId: request.claimRequestId,
    });
  const accepted = await claimMizarSource(f.installationId, f.seasonId, committed);
  expect(accepted).toEqual({ claimed: true, authorityRevision: 1 });
  expect(await claimMizarSource(f.installationId, f.seasonId, claim)).toEqual(accepted);
  expect(await recover(committed, f.installationBId)).toMatchObject({ status: "cancelled" });
  expect(await recover(committed)).toMatchObject({
    status: "found",
    claimRequestId: committed.claimRequestId,
    source: { authorityRevision: 1, state: "open" },
  });
  await releaseMizarSource(
    f.installationId,
    f.seasonId,
    {
      matchId: f.matchId,
      producerInstanceId: f.producerInstanceId,
      liveSessionId: f.liveSessionId,
    },
    1,
  );
  await expect(claimMizarSource(f.installationId, f.seasonId, committed)).rejects.toThrow(
    "原网站同步申请已结清",
  );
  expect(await recover(committed)).toMatchObject({
    source: { authorityRevision: 1, state: "closed" },
  });

  const unreceived = { ...claim, claimRequestId: randomUUID() };
  expect(await recover(unreceived)).toEqual({
    status: "cancelled",
    claimRequestId: unreceived.claimRequestId,
  });
  await expect(claimMizarSource(f.installationId, f.seasonId, unreceived)).rejects.toThrow(
    "原网站同步申请已结清",
  );

  const racing = {
    ...claim,
    contextRevision: (await loadMizarMatchDocument(f.matchId, f.seasonId)).revision,
    claimRequestId: randomUUID(),
  };
  const [result, receipt] = await Promise.all([
    claimMizarSource(f.installationId, f.seasonId, racing).catch((error: unknown) => {
      expect(error).toEqual(
        expect.objectContaining({ message: expect.stringContaining("原网站同步申请已结清") }),
      );
      return { claimed: false };
    }),
    recover(racing),
  ]);
  expect(receipt.status).toBe(result.claimed ? "found" : "cancelled");
  const rows = await db
    .select()
    .from(schema.matchLiveSessions)
    .where(eq(schema.matchLiveSessions.matchId, f.matchId));
  expect(rows).toHaveLength(result.claimed ? 2 : 1);
});

it("fences legacy requests by their original scope without retiring a numbered claim", async () => {
  const f = await seedFixture();
  const scope = {
    matchId: f.matchId,
    producerInstanceId: f.producerInstanceId,
    liveSessionId: f.liveSessionId,
  };
  const claim = {
    ...scope,
    programSourceGeneration: 0,
    mapEpoch: 0,
    contextRevision: (await loadMizarMatchDocument(f.matchId, f.seasonId)).revision,
    lineupSteam64: f.steam64,
  };
  expect(await recoverLegacyMizarClaim(f.installationBId, f.seasonId, scope)).toMatchObject({
    status: "fenced",
    scope: { installationId: f.installationBId },
  });
  await expect(
    claimMizarSource(f.installationBId, f.seasonId, { ...claim, takeover: true }),
  ).rejects.toThrow("旧版认领已结清");
  expect(await recoverLegacyMizarClaim(f.installationId, f.seasonId, scope)).toMatchObject({
    status: "found",
    source: { authorityRevision: 1, state: "open" },
  });
  await releaseMizarSource(f.installationId, f.seasonId, scope, 1);
  expect(await recoverLegacyMizarClaim(f.installationId, f.seasonId, scope)).toMatchObject({
    status: "fenced",
    scope: { installationId: f.installationId },
  });
  const accepted = await claimMizarSource(f.installationId, f.seasonId, {
    ...claim,
    claimRequestId: randomUUID(),
  });
  expect(accepted.claimed).toBe(true);
  if (!accepted.claimed) throw new Error("Expected a numbered claim");
  expect(await recoverLegacyMizarClaim(f.installationId, f.seasonId, scope)).toEqual({
    status: "ambiguous",
  });
  expect(
    await readMizarSourceStatus(f.installationId, f.seasonId, {
      ...scope,
      authorityRevision: accepted.authorityRevision,
    }),
  ).toMatchObject({ status: "found", source: { state: "open" } });
});

it("checks receipt changes, quiet period, authority and concurrent precise cleanup without altering history", async () => {
  const f = await seedFixture();
  auth.userId = f.fixtureUserIds[0]!;
  await db.insert(schema.seasonAdminGrants).values({ userId: auth.userId, seasonId: f.seasonId });
  const old = new Date(Date.now() - 30 * 60_000);
  await db
    .update(schema.matches)
    .set({ status: "finished", completedAt: old, scoreA: 2, scoreB: 0 })
    .where(eq(schema.matches.id, f.matchId));
  await db
    .update(schema.matchLiveSessions)
    .set({ openedAt: old })
    .where(eq(schema.matchLiveSessions.id, f.sessionId));
  const read = async () =>
    (await listSourceSessions(f.seasonId)).rows.find((row) => row.sessionId === f.sessionId)!;
  const command = (row: Awaited<ReturnType<typeof read>>) => ({
    sessionId: row.sessionId,
    identity: row.identity,
    expectedVersion: row.expectedVersion,
    reason: "",
  });
  const before = await read();
  expect(before.blockedReason).toBeNull();
  await expect(
    closeCompletedSource(f.seasonId, f.fixtureUserIds[1]!, command(before)),
  ).rejects.toThrow();
  await db.insert(schema.mizarReliableReceipts).values({
    sessionId: f.sessionId,
    idempotencyKey: randomUUID(),
    eventHash: "fixture",
    kind: "map_player_snapshot",
    outcome: "observed",
  });
  expect(await closeCompletedSource(f.seasonId, auth.userId, command(before))).toEqual({
    status: "changed",
  });
  const recent = await read();
  expect(recent.latestReceipt?.kind).toBe("map_player_snapshot");
  expect(recent.blockedReason).toContain("15 分钟");
  expect(await closeCompletedSource(f.seasonId, auth.userId, command(recent))).toMatchObject({
    status: "blocked",
  });
  await db
    .update(schema.mizarReliableReceipts)
    .set({ acceptedAt: old })
    .where(eq(schema.mizarReliableReceipts.sessionId, f.sessionId));
  const ready = await read();
  const intent = randomUUID(),
    pairing = randomUUID();
  await db
    .insert(schema.dakPairingIntents)
    .values({ id: intent, pollTokenHash: randomUUID(), expiresAt: new Date(Date.now() + 60_000) });
  await db.insert(schema.dakPairings).values({
    id: pairing,
    pairingIntentId: intent,
    userId: auth.userId,
    tokenHash: randomUUID(),
    scopes: [],
    seasonIds: [f.seasonId],
  });
  await db.insert(schema.matchDemoImports).values({
    seasonId: f.seasonId,
    matchId: f.matchId,
    matchMapId: f.mapOneId,
    stageKey: "fixture-stage",
    demoSha256: "a".repeat(64),
    payloadSha256: "b".repeat(64),
    contractVersion: "rivalhub-demo-evidence/1",
    semanticProfile: "fixture",
    analysisVersion: "fixture",
    evidenceRevision: "fixture",
    status: "confirmed",
    payload: {},
    submittedByPairingId: pairing,
    confirmedAt: old,
  });
  const matchBefore = await db
    .select()
    .from(schema.matches)
    .where(eq(schema.matches.id, f.matchId));
  const mapsBefore = await db
    .select()
    .from(schema.matchMaps)
    .where(eq(schema.matchMaps.matchId, f.matchId));
  const receiptsBefore = await db
    .select()
    .from(schema.mizarReliableReceipts)
    .where(eq(schema.mizarReliableReceipts.sessionId, f.sessionId));
  const demosBefore = await db
    .select()
    .from(schema.matchDemoImports)
    .where(eq(schema.matchDemoImports.matchId, f.matchId));
  const results = await Promise.all([
    closeCompletedSource(f.seasonId, auth.userId, command(ready)),
    closeCompletedSource(f.seasonId, auth.userId, command(ready)),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual(["already_closed", "closed"]);
  expect(await db.select().from(schema.matches).where(eq(schema.matches.id, f.matchId))).toEqual(
    matchBefore,
  );
  expect(
    await db.select().from(schema.matchMaps).where(eq(schema.matchMaps.matchId, f.matchId)),
  ).toEqual(mapsBefore);
  expect(
    await db
      .select()
      .from(schema.mizarReliableReceipts)
      .where(eq(schema.mizarReliableReceipts.sessionId, f.sessionId)),
  ).toEqual(receiptsBefore);
  expect(
    await db
      .select()
      .from(schema.matchDemoImports)
      .where(eq(schema.matchDemoImports.matchId, f.matchId)),
  ).toEqual(demosBefore);
  expect(
    await db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, f.matchId),
          eq(schema.auditLogs.action, "mizar.source.admin_cleanup"),
        ),
      ),
  ).toHaveLength(1);
});

it("authenticates the status route and never permits a revoked installation", async () => {
  const f = await seedFixture();
  const { hashCredential } = await import("@/lib/mizar/installation");
  const { GET, POST } = await import("@/app/api/mizar/[operation]/route");
  const syntheticToken = `rh_mizar_${randomUUID()}_${"a".repeat(64)}`;
  await db
    .update(schema.mizarInstallations)
    .set({ credentialHash: hashCredential(syntheticToken) })
    .where(eq(schema.mizarInstallations.id, f.installationId));
  const query = new URLSearchParams({
    matchId: f.matchId,
    producerInstanceId: f.producerInstanceId,
    liveSessionId: f.liveSessionId,
  });
  const invoke = (authorization: string | null) =>
    GET(
      new Request(`http://localhost/api/mizar/source-status?${query}`, {
        headers: authorization ? { authorization } : {},
      }),
      { params: Promise.resolve({ operation: "source-status" }) },
    );
  expect((await invoke(null)).status).toBe(403);
  const response = await invoke(`Bearer ${syntheticToken}`);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const body = await response.json();
  expect(body).toMatchObject({
    status: "found",
    source: { sessionId: f.sessionId, competitionId: f.seasonId },
  });
  expect(JSON.stringify(body)).not.toContain("credential");
  const recoveryUrl = "http://localhost/api/mizar/claim-recovery";
  const recoveryContext = { params: Promise.resolve({ operation: "claim-recovery" }) };
  const headers = { authorization: `Bearer ${syntheticToken}`, "content-type": "application/json" };
  const capability = await GET(new Request(recoveryUrl, { headers }), recoveryContext);
  expect(await capability.json()).toEqual({ version: 1, legacyScope: true });
  const claimRequestId = randomUUID();
  const recover = () =>
    POST(
      new Request(recoveryUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ ...Object.fromEntries(query), claimRequestId }),
      }),
      recoveryContext,
    );
  const cancelled = await recover();
  expect(cancelled.status).toBe(200);
  expect(await cancelled.json()).toEqual({ status: "cancelled", claimRequestId });
  await db
    .update(schema.mizarInstallations)
    .set({ revokedAt: new Date() })
    .where(eq(schema.mizarInstallations.id, f.installationId));
  expect((await invoke(`Bearer ${syntheticToken}`)).status).toBe(403);
  expect((await recover()).status).toBe(403);
});

it("blocks unconfirmed, future and active matches and keeps the owner/super-admin boundary", async () => {
  const f = await seedFixture();
  auth.userId = f.fixtureUserIds[0]!;
  await db.insert(schema.seasonAdminGrants).values({ userId: auth.userId, seasonId: f.seasonId });
  const old = new Date(Date.now() - 3_600_000);
  await db
    .update(schema.matchLiveSessions)
    .set({ openedAt: old })
    .where(eq(schema.matchLiveSessions.id, f.sessionId));
  const read = async () =>
    (await listSourceSessions(f.seasonId)).rows.find((row) => row.sessionId === f.sessionId)!;
  for (const state of [
    { status: "in_progress" as const, completedAt: null, scoreA: null, scoreB: null },
    { status: "cancelled" as const, completedAt: old, scoreA: null, scoreB: null },
    {
      status: "finished" as const,
      completedAt: new Date(Date.now() + 3_600_000),
      scoreA: 2,
      scoreB: 0,
    },
    { status: "finished" as const, completedAt: old, scoreA: null, scoreB: null },
  ]) {
    await db.update(schema.matches).set(state).where(eq(schema.matches.id, f.matchId));
    const row = await read();
    expect(
      await closeCompletedSource(f.seasonId, auth.userId, {
        sessionId: row.sessionId,
        identity: row.identity,
        expectedVersion: row.expectedVersion,
        reason: "",
      }),
    ).toMatchObject({ status: "blocked" });
  }
  await db
    .update(schema.matches)
    .set({ status: "finished", completedAt: old, scoreA: 2, scoreB: 0 })
    .where(eq(schema.matches.id, f.matchId));
  const row = await read();
  const command = {
    sessionId: row.sessionId,
    identity: row.identity,
    expectedVersion: row.expectedVersion,
    reason: "",
  };
  await db
    .update(schema.matches)
    .set({ updatedAt: new Date() })
    .where(eq(schema.matches.id, f.matchId));
  expect(await closeCompletedSource(f.seasonId, auth.userId, command)).toEqual({
    status: "changed",
  });
  const current = await read();
  const currentCommand = { ...command, expectedVersion: current.expectedVersion };
  await db
    .delete(schema.seasonAdminGrants)
    .where(
      and(
        eq(schema.seasonAdminGrants.userId, auth.userId),
        eq(schema.seasonAdminGrants.seasonId, f.seasonId),
      ),
    );
  await expect(closeCompletedSource(f.seasonId, auth.userId, currentCommand)).rejects.toThrow();
  const other = f.fixtureUserIds[1]!;
  await db.update(schema.users).set({ role: "super_admin" }).where(eq(schema.users.id, other));
  await expect(closeCompletedSource(f.seasonId, other, currentCommand)).rejects.toThrow();
  expect(
    await closeCompletedSource(f.seasonId, other, { ...currentCommand, reason: "核对赛后来源" }),
  ).toEqual({ status: "closed" });
});

it("serializes close with reliable ingress and rejects a late event after closing", async () => {
  const f = await seedFixture();
  auth.userId = f.fixtureUserIds[0]!;
  await db.insert(schema.seasonAdminGrants).values({ userId: auth.userId, seasonId: f.seasonId });
  const old = new Date(Date.now() - 3_600_000);
  await db
    .update(schema.matches)
    .set({ status: "finished", completedAt: old, scoreA: 2, scoreB: 0 })
    .where(eq(schema.matches.id, f.matchId));
  await db
    .update(schema.matchLiveSessions)
    .set({ openedAt: old })
    .where(eq(schema.matchLiveSessions.id, f.sessionId));
  const row = (await listSourceSessions(f.seasonId)).rows.find(
    (item) => item.sessionId === f.sessionId,
  )!;
  const { ingestMizarReliable } = await import("@/lib/mizar/reliable");
  const { RELIABLE_EVENT_SCHEMA_VERSION } = await import("@/lib/mizar/protocol");
  const event = {
    schemaVersion: RELIABLE_EVENT_SCHEMA_VERSION,
    idempotencyKey: randomUUID(),
    cursor: {
      producerInstanceId: f.producerInstanceId,
      liveSessionId: f.liveSessionId,
      runtimeSeq: 1,
      programSourceGeneration: 0,
      programReceiveSequence: 1,
      mapEpoch: 1,
    },
    observedAt: old.toISOString(),
    matchId: f.matchId,
    competitionId: f.seasonId,
    contextRevision: f.contextRevision,
    mapId: f.mapOneId,
    mapName: "de_ancient",
    entryAId: f.entryAId,
    entryBId: f.entryBId,
    evidence: {
      identity: "matched",
      telemetryFresh: true,
      contextFresh: true,
      source: "runtime-transition",
    },
    kind: "series_ended",
    payload: { scoreA: 2, scoreB: 0 },
  };
  const [close, ingest] = await Promise.allSettled([
    closeCompletedSource(f.seasonId, auth.userId, {
      sessionId: row.sessionId,
      identity: row.identity,
      expectedVersion: row.expectedVersion,
      reason: "",
    }),
    ingestMizarReliable(f.installationId, f.seasonId, event, f.authorityRevision),
  ]);
  expect(close.status).toBe("fulfilled");
  if (close.status !== "fulfilled") throw close.reason;
  if (close.value.status === "closed") expect(ingest.status).toBe("rejected");
  else {
    expect(close.value.status).toBe("changed");
    expect(ingest.status).toBe("fulfilled");
  }
  const source = (
    await db
      .select()
      .from(schema.matchLiveSessions)
      .where(eq(schema.matchLiveSessions.id, f.sessionId))
  )[0]!;
  if (source.closedAt)
    await expect(
      ingestMizarReliable(
        f.installationId,
        f.seasonId,
        { ...event, idempotencyKey: randomUUID() },
        f.authorityRevision,
      ),
    ).rejects.toThrow();
});

it("serializes precise cleanup with installation revocation", async () => {
  const f = await seedFixture();
  auth.userId = f.fixtureUserIds[0]!;
  await db.insert(schema.seasonAdminGrants).values({ userId: auth.userId, seasonId: f.seasonId });
  const old = new Date(Date.now() - 3_600_000);
  await db
    .update(schema.matches)
    .set({ status: "finished", completedAt: old, scoreA: 2, scoreB: 0 })
    .where(eq(schema.matches.id, f.matchId));
  await db
    .update(schema.matchLiveSessions)
    .set({ openedAt: old })
    .where(eq(schema.matchLiveSessions.id, f.sessionId));
  const row = (await listSourceSessions(f.seasonId)).rows.find(
    (item) => item.sessionId === f.sessionId,
  )!;
  const { revokeMizarInstallation } = await import("@/lib/mizar/installation");
  const [close, revoke] = await Promise.all([
    closeCompletedSource(f.seasonId, auth.userId, {
      sessionId: row.sessionId,
      identity: row.identity,
      expectedVersion: row.expectedVersion,
      reason: "",
    }),
    revokeMizarInstallation(f.installationId, f.seasonId, auth.userId),
  ]);
  expect(["closed", "already_closed"]).toContain(close.status);
  expect(revoke.revoked).toBe(true);
  const source = (
    await db
      .select()
      .from(schema.matchLiveSessions)
      .where(eq(schema.matchLiveSessions.id, f.sessionId))
  )[0]!;
  expect(["admin_completed_cleanup", "revoked"]).toContain(source.closeReason);
});

it("renews only the exact source, expires it at its deadline and accepts an idempotent late result", async () => {
  const f = await seedFixture();
  const { renewMizarSource } = await import("@/lib/mizar/source");
  const { ingestMizarReliableV2 } = await import("@/lib/mizar/reliable-v2");
  const identity = {
    matchId: f.matchId,
    producerInstanceId: f.producerInstanceId,
    liveSessionId: f.liveSessionId,
  };
  const source = () =>
    db.query.matchLiveSessions.findFirst({
      where: eq(schema.matchLiveSessions.id, f.sessionId),
    });
  const nearDeadline = new Date(Date.now() + 15_000);
  await db
    .update(schema.matchLiveSessions)
    .set({ leaseExpiresAt: nearDeadline })
    .where(eq(schema.matchLiveSessions.id, f.sessionId));
  await expect(renewMizarSource(f.installationBId, f.seasonId, identity, 1)).rejects.toThrow();
  await expect(renewMizarSource(f.installationId, f.seasonId, identity, 2)).rejects.toThrow();
  expect((await source())?.leaseExpiresAt).toEqual(nearDeadline);
  await renewMizarSource(f.installationId, f.seasonId, identity, 1);
  expect((await source())!.leaseExpiresAt.getTime()).toBeGreaterThan(nearDeadline.getTime());
  const expiredAt = new Date(Date.now() - 1000);
  await db
    .update(schema.matchLiveSessions)
    .set({ leaseExpiresAt: expiredAt })
    .where(eq(schema.matchLiveSessions.id, f.sessionId));
  expect(await readMizarSourceStatus(f.installationId, f.seasonId, identity)).toMatchObject({
    status: "found",
    source: { state: "closed", closeReason: "lease_expired" },
  });
  await expect(renewMizarSource(f.installationId, f.seasonId, identity, 1)).rejects.toThrow();
  expect(await source()).toMatchObject({
    closedAt: expiredAt,
    leaseExpiresAt: expiredAt,
    closeReason: "lease_expired",
  });
  const ended = {
    schemaVersion: "mizar.reliable-event.v2",
    idempotencyKey: randomUUID(),
    observedAt: expiredAt.toISOString(),
    matchId: f.matchId,
    competitionId: f.seasonId,
    entryAId: f.entryAId,
    entryBId: f.entryBId,
    mapId: f.mapOneId,
    mapName: "de_ancient",
    session: {
      producerInstanceId: f.producerInstanceId,
      liveSessionId: f.liveSessionId,
      authorityRevision: 1,
    },
    kind: "map_ended",
    payload: { scoreA: 13, scoreB: 9, scoreCT: 13, scoreT: 9, lineupSteam64: f.steam64 },
  };
  const send = () => ingestMizarReliableV2(f.installationId, f.seasonId, ended);
  expect(await send()).toMatchObject({ outcome: "canonicalized", duplicate: false });
  expect(await send()).toMatchObject({ outcome: "canonicalized", duplicate: true });
  expect((await source())?.leaseExpiresAt).toEqual(expiredAt);
  const context = await loadMizarMatchDocument(f.matchId, f.seasonId);
  const takeover = {
    ...identity,
    producerInstanceId: "backup",
    contextRevision: context.revision,
    programSourceGeneration: 0,
    mapEpoch: 1,
  };
  expect(await claimMizarSource(f.installationBId, f.seasonId, takeover)).toMatchObject({
    claimed: true,
    authorityRevision: 2,
  });
  await expect(renewMizarSource(f.installationId, f.seasonId, identity, 1)).rejects.toThrow();
  expect(await send()).toMatchObject({ outcome: "canonicalized", duplicate: true });
  await releaseMizarSource(f.installationBId, f.seasonId, takeover, 2);
  expect(
    await ingestMizarReliableV2(f.installationId, f.seasonId, {
      ...ended,
      idempotencyKey: randomUUID(),
      mapId: f.mapTwoId,
      mapName: "de_mirage",
    }),
  ).toEqual({ outcome: "needs_attention", warning: "result_conflict", duplicate: false });
  expect(
    await db.query.matchMaps.findFirst({ where: eq(schema.matchMaps.id, f.mapTwoId) }),
  ).toMatchObject({ completedAt: null, scoreA: null, scoreB: null });
});

it("gives legacy claims a transition lease and rejects replay after a short lease expires", async () => {
  const f = await seedFixture();
  const identity = {
    matchId: f.matchId,
    producerInstanceId: f.producerInstanceId,
    liveSessionId: f.liveSessionId,
  };
  await releaseMizarSource(f.installationId, f.seasonId, identity, 1);
  const claim = {
    ...identity,
    contextRevision: (await loadMizarMatchDocument(f.matchId, f.seasonId)).revision,
    programSourceGeneration: 0,
    mapEpoch: 1,
  };
  const readSource = (revision: number) =>
    db.query.matchLiveSessions.findFirst({
      where: and(
        eq(schema.matchLiveSessions.matchId, f.matchId),
        eq(schema.matchLiveSessions.authorityRevision, revision),
      ),
    });
  expect(await claimMizarSource(f.installationId, f.seasonId, claim)).toMatchObject({
    claimed: true,
    authorityRevision: 2,
  });
  const legacy = (await readSource(2))!;
  expect(legacy.leaseExpiresAt.getTime() - legacy.openedAt.getTime()).toBeGreaterThan(
    23 * 3600_000,
  );
  await releaseMizarSource(f.installationId, f.seasonId, identity, 2);

  const shortClaim = { ...claim, lease: true, claimRequestId: randomUUID() };
  const accepted = { claimed: true, authorityRevision: 3 };
  expect(await claimMizarSource(f.installationId, f.seasonId, shortClaim)).toEqual(accepted);
  expect(await claimMizarSource(f.installationId, f.seasonId, shortClaim)).toEqual(accepted);
  const source = (await readSource(3))!;
  expect(source.leaseExpiresAt.getTime() - source.openedAt.getTime()).toBeLessThan(65_000);
  await db
    .update(schema.matchLiveSessions)
    .set({ leaseExpiresAt: new Date(Date.now() - 1000) })
    .where(eq(schema.matchLiveSessions.id, source.id));
  expect((await readSource(3))?.closedAt).toBeNull();
  await expect(claimMizarSource(f.installationId, f.seasonId, shortClaim)).rejects.toThrow(
    "原网站同步申请已结清",
  );
});
