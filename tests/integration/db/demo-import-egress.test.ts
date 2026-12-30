import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Pool } from "pg";
import { sql } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { createLocalPool } from "./harness/database";

const observation = vi.hoisted(() => ({
  userId: "",
  queries: [] as { sql: string; params: unknown[] }[],
}));

// Observe actual PostgreSQL queries, including transactions, without replacing
// any query/lineage behavior with mocks.
vi.mock("@/db/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/db/client")>();
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const schema = await import("@/db/schema");
  return {
    ...actual,
    db: drizzle((actual.db as typeof actual.db & { $client: Pool }).$client, {
      schema,
      logger: { logQuery: (sql, params) => observation.queries.push({ sql, params }) },
    }),
  };
});
vi.mock("@/lib/auth/session", () => ({
  requireSeasonAdmin: vi.fn(async () => ({ userId: observation.userId })),
}));
const personaBoundary = vi.hoisted(() => ({ read: vi.fn().mockResolvedValue(new Map()) }));
vi.mock("@/lib/steam-profiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/steam-profiles")>()),
  loadOrFetchSteamProfiles: personaBoundary.read,
}));
vi.mock("@/lib/admin/matches/demo-review", () => ({
  loadAdminDemoReview: vi.fn(async (_tx: unknown, row: { id: string }) => ({
    importId: row.id,
    participants: [],
  })),
}));

import { db, type TxDb } from "@/db/client";
import { GET as getEvents } from "@/app/api/integrations/dak/events/route";
import { PUT as uploadArchive } from "@/app/api/integrations/dak/imports/[importId]/archive/route";
import { hashOpaque } from "@/lib/integrations/pairing-security";
import { requireSeasonAdmin } from "@/lib/auth/session";
import { resolveAuditTargets, auditTargetKey } from "@/lib/audit/targets";
import { loadAdminMatchOverview, loadAdminMatchWorkspace } from "@/lib/admin/matches/overview";
import { loadAdminMatchWorkbench } from "@/lib/admin/matches/workbench";
import { loadAdminDemoReview } from "@/lib/admin/matches/demo-review";
import { readAdminDemoReview } from "@/lib/admin/matches/demo-review-read";
import { readAdminDemoQuality } from "@/lib/admin/matches/demo-quality-read";
import { readRivalHubEvents } from "@/lib/demo-integration/read";
import {
  lockDemoImportLineageInTx,
  resolveDemoImportLineageInTx,
} from "@/lib/demo-integration/promotion";
import {
  revalidateNeedsAttentionImportsForSteam64,
  revalidateSeasonNeedsAttentionImports,
} from "@/lib/demo-integration/revalidation";
import { buildEvidenceRevisionForTarget, sha256Json } from "@/lib/demo-integration/revision";
import { loadCanonicalTarget } from "@/lib/demo-integration/validation";
import { parseRivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";

function importReads() {
  return observation.queries.filter(
    ({ sql }) => /^select\b/i.test(sql) && /from "match_demo_imports"/i.test(sql),
  );
}

function payloadReads() {
  return importReads().filter(({ sql }) => /"payload"/.test(sql.split(/\sfrom\s/i)[0]!));
}

describe("Demo metadata PostgreSQL egress boundary", () => {
  it("keeps catalog, counts and lineage payload-free and reads only selected review/recheck artifacts", async () => {
    const pool = createLocalPool();
    const ids = {
      user: randomUUID(),
      season: randomUUID(),
      match: randomUUID(),
      pairingIntent: randomUUID(),
      pairing: randomUUID(),
      entries: [randomUUID(), randomUUID()],
      revisions: [randomUUID(), randomUUID()],
      maps: Array.from({ length: 5 }, () => randomUUID()),
    };
    observation.userId = ids.user;
    const slug = `demo-egress-${ids.season}`;
    const fixture = parseRivalHubDemoEvidenceV1(
      JSON.parse(
        readFileSync(
          resolve(process.cwd(), "tests/fixtures/demo-evidence/normal-map-v1.json"),
          "utf8",
        ),
      ),
    );
    const steam64 = fixture.participants[0]!.steamId64;
    const unrelated = parseRivalHubDemoEvidenceV1(
      JSON.parse(JSON.stringify(fixture).replaceAll(steam64, "76561198999999999")),
    );
    const demoHash = fixture.source.demoSha256;
    const pairingToken = randomUUID();
    async function addImport(
      mapIndex: number,
      status: string,
      payload: unknown,
      order: number,
      semanticProfile = "dak-stable/3",
    ) {
      const id = randomUUID();
      await pool.query(
        `INSERT INTO match_demo_imports (
        id, season_id, match_id, match_map_id, stage_key, demo_sha256, payload_sha256,
        contract_version, semantic_profile, analysis_version, evidence_revision, status, payload,
        submitted_by_pairing_id, created_at
      ) VALUES ($1, $2, $3, $4, 'fixture-stage', $5, $6, 'rivalhub-demo-evidence/1', $7, $8, $9, $10, $11::jsonb, $12, $13)`,
        [
          id,
          ids.season,
          ids.match,
          ids.maps[mapIndex],
          demoHash,
          sha256Json(payload),
          semanticProfile,
          fixture.contract.analysisVersion,
          fixture.target.evidenceRevision,
          status,
          JSON.stringify(payload),
          ids.pairing,
          new Date(Date.UTC(2026, 8, 1, 0, 0, order)),
        ],
      );
      return id;
    }

    try {
      await pool.query("INSERT INTO users (id, email, role) VALUES ($1, $2, 'super_admin')", [
        ids.user,
        `${ids.user}@local.test`,
      ]);
      await pool.query(
        "INSERT INTO seasons (id, slug, name, kind, status, stage_plan) VALUES ($1, $2, 'Egress test', 'Custom', 'playing', $3::json)",
        [
          ids.season,
          slug,
          JSON.stringify([
            {
              key: "fixture-stage",
              name: "Fixture",
              type: "round_robin",
              teamCount: 2,
              advanceTiers: [],
            },
          ]),
        ],
      );
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SET CONSTRAINTS ALL DEFERRED");
        for (let i = 0; i < ids.entries.length; i++) {
          await client.query(
            `INSERT INTO competition_entries (id, competition_id, source, name, representative_user_id, current_roster_revision_id)
            VALUES ($1, $2, 'event_native', $3, $4, $5)`,
            [ids.entries[i], ids.season, `Entry ${i}`, ids.user, ids.revisions[i]],
          );
          await client.query(
            `INSERT INTO competition_entry_roster_revisions (id, entry_id, revision_number, status, created_by)
            VALUES ($1, $2, 1, 'draft', 'demo-egress-test')`,
            [ids.revisions[i], ids.entries[i]],
          );
          await client.query(
            `INSERT INTO competition_entry_representative_changes (entry_id, to_user_id, changed_by_actor_id)
            VALUES ($1, $2, 'demo-egress-test')`,
            [ids.entries[i], ids.user],
          );
        }
        await client.query("COMMIT");
      } finally {
        client.release();
      }
      await pool.query(
        `INSERT INTO matches (id, season_id, entry_a_id, entry_b_id, stage, format)
        VALUES ($1, $2, $3, $4, 'fixture-stage', 'bo5')`,
        [ids.match, ids.season, ...ids.entries],
      );
      for (const [index, id] of ids.maps.entries()) {
        await pool.query(
          "INSERT INTO match_maps (id, match_id, map_order, map_name) VALUES ($1, $2, $3, $4)",
          [
            id,
            ids.match,
            index + 1,
            ["de_ancient", "de_inferno", "de_mirage", "de_nuke", "de_anubis"][index],
          ],
        );
      }
      await pool.query(
        "INSERT INTO dak_pairing_intents (id, poll_token_hash, expires_at) VALUES ($1, $2, now() + interval '1 hour')",
        [ids.pairingIntent, randomUUID()],
      );
      await pool.query(
        `INSERT INTO dak_pairings (id, pairing_intent_id, user_id, token_hash, scopes, season_ids)
        VALUES ($1, $2, $3, $4, ARRAY['event:read', 'demo:submit'], ARRAY[$5])`,
        [ids.pairing, ids.pairingIntent, ids.user, hashOpaque(pairingToken), ids.season],
      );

      // Historical payloads are deliberately large and must never be returned
      // for a status-only read, even if the displayed current row is rejected.
      await addImport(0, "needs_attention", { ignored: "x".repeat(1024 * 1024) }, 1);
      const confirmed = await addImport(0, "confirmed", { ignored: "y".repeat(1024 * 1024) }, 2);
      const confirmedTarget = await db.transaction((tx) =>
        loadCanonicalTarget(tx, {
          seasonId: ids.season,
          matchId: ids.match,
          matchMapId: ids.maps[0]!,
        }),
      );
      await pool.query("UPDATE match_demo_imports SET validated_revision = $1 WHERE id = $2", [
        buildEvidenceRevisionForTarget(confirmedTarget),
        confirmed,
      ]);
      await addImport(1, "needs_attention", { ignored: "z".repeat(1024 * 1024) }, 1);
      const rejected = await addImport(1, "rejected", { rejected: true }, 2);
      const related = await addImport(2, "needs_attention", fixture, 1);
      await addImport(2, "superseded", { newer: "superseded" }, 3);
      await addImport(2, "needs_attention", { newer: "legacy" }, 4, "dak-stable/2");
      const other = await addImport(3, "needs_attention", unrelated, 1);
      const invalid = await addImport(
        4,
        "needs_attention",
        { participants: [{ steamId64: steam64 }] },
        1,
      );

      const bytes = Uint8Array.from(
        readFileSync("tests/fixtures/demo-evidence/prism-synthetic.zip"),
      );
      const putArchive = (
        body: Uint8Array<ArrayBuffer>,
        importId = confirmed,
        headers: Record<string, string> = {},
      ) =>
        uploadArchive(
          new Request(`http://localhost/api/integrations/dak/imports/${importId}/archive`, {
            method: "PUT",
            body,
            headers: {
              Authorization: `Bearer ${pairingToken}`,
              "Content-Type": "application/zip",
              "X-Demo-Sha256": demoHash,
              "X-Archive-Sha256": createHash("sha256").update(body).digest("hex"),
              "X-Schema-Version": "cs2-demo-format/3.2",
              "X-Exporter-Version": "cs2df/6.2.0",
              ...headers,
            },
          }),
          { params: Promise.resolve({ importId }) },
        );
      // Both outer hashes identify this import and byte stream; the inner manifest still wins.
      const mismatch = await putArchive(bytes, confirmed, { "X-Exporter-Version": "cs2df/6.1.0" });
      expect(mismatch.status).toBe(400);
      expect(await mismatch.json()).toMatchObject({ error: { code: "VALIDATION_FAILED" } });

      // Use the actual authenticated catalog and completed-map guard. Restore the
      // original scheduled fixture at the end to preserve this test's egress checks.
      const mapId = ids.maps[0]!;
      await pool.query(
        "UPDATE match_maps SET score_a = 13, score_b = 9, completed_at = now() WHERE id = $1",
        [mapId],
      );
      const catalog = async (optIn: boolean) =>
        getEvents(
          new Request(
            `http://localhost/api/integrations/dak/events?archiveStatus=1${optIn ? "&archivePrecondition=1" : ""}`,
            { headers: { Authorization: `Bearer ${pairingToken}` } },
          ),
        );
      const legacyCatalog = await (await catalog(false)).json();
      expect(legacyCatalog).not.toHaveProperty("archivePrecondition");
      const currentCatalog = await (await catalog(true)).json();
      expect(currentCatalog.archivePrecondition).toBe("current/1");
      const delivered = currentCatalog.events[0].series[0].maps.find(
        (map: { id: string }) => map.id === mapId,
      );
      expect(delivered).toMatchObject({ importId: confirmed, hasArchive: false });
      const guarded = {
        "X-Archive-Current-Map": mapId,
        "X-Archive-Current-Revision": delivered.evidenceRevision as string,
      };
      await pool.query("UPDATE match_demo_imports SET validated_revision = $1 WHERE id = $2", [
        guarded["X-Archive-Current-Revision"],
        confirmed,
      ]);
      expect((await putArchive(bytes, confirmed, { "X-Archive-Current-Map": mapId })).status).toBe(
        400,
      );
      expect(
        (await putArchive(bytes, confirmed, { ...guarded, "X-Archive-Current-Map": ids.maps[1]! }))
          .status,
      ).toBe(409);

      // Actual concurrent PostgreSQL transactions: the guarded PUT must wait
      // behind the existing identity/lineage locks, then observe the committed
      // change rather than attaching to the previously delivered snapshot.
      async function raceGuardedWrite(change: (tx: TxDb) => Promise<unknown>) {
        let pending: Promise<Response> | undefined;
        await db.transaction(async (tx) => {
          await lockDemoImportLineageInTx(tx, mapId);
          await loadCanonicalTarget(tx, {
            seasonId: ids.season,
            matchId: ids.match,
            matchMapId: mapId,
          });
          const writer = await tx.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
          pending = putArchive(bytes, confirmed, guarded);
          const deadline = Date.now() + 3_000;
          for (;;) {
            const wait = await pool.query<{ waiting: boolean }>(
              "SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND $1::int = ANY(pg_blocking_pids(pid))) AS waiting",
              [writer.rows[0]!.pid],
            );
            if (wait.rows[0]?.waiting) break;
            if (Date.now() >= deadline)
              throw new Error("Guarded archive PUT did not wait for the canonical writer");
            await new Promise((resolve) => setTimeout(resolve, 10));
          }
          await change(tx);
        });
        const response = await pending!;
        expect(response.status).toBe(409);
        expect(await response.json()).toMatchObject({ error: { code: "CONTENT_CONFLICT" } });
        const count = await pool.query(
          "SELECT count(*)::int AS count FROM match_demo_archives WHERE match_map_id = $1",
          [mapId],
        );
        expect(count.rows[0]?.count).toBe(0);
      }

      await raceGuardedWrite((tx) =>
        tx.execute(sql`UPDATE match_maps SET score_b = 8 WHERE id = ${mapId}`),
      );
      await pool.query("UPDATE match_maps SET score_b = 9 WHERE id = $1", [mapId]);
      const replacementImport = randomUUID();
      await raceGuardedWrite(async (tx) => {
        await tx.execute(
          sql`UPDATE match_demo_imports SET status = 'superseded' WHERE id = ${confirmed}`,
        );
        await tx.execute(sql`
          INSERT INTO match_demo_imports (
            id, season_id, match_id, match_map_id, stage_key, demo_sha256, payload_sha256,
            contract_version, semantic_profile, analysis_version, evidence_revision, status, payload,
            submitted_by_pairing_id, created_at
          ) SELECT ${replacementImport}, season_id, match_id, match_map_id, stage_key, demo_sha256,
            ${sha256Json({ guardReplacement: true })}, contract_version, semantic_profile, analysis_version,
            evidence_revision, 'needs_attention', '{"guardReplacement":true}'::jsonb, submitted_by_pairing_id, now()
          FROM match_demo_imports WHERE id = ${confirmed}
        `);
      });
      await pool.query("DELETE FROM match_demo_imports WHERE id = $1", [replacementImport]);
      await pool.query("UPDATE match_demo_imports SET status = 'confirmed' WHERE id = $1", [
        confirmed,
      ]);

      const uploads = await Promise.all([putArchive(bytes, confirmed, guarded), putArchive(bytes)]);
      expect(uploads.map((response) => response.status)).toEqual([200, 200]);
      const receipts = await Promise.all(uploads.map((response) => response.json()));
      expect(receipts.map((receipt) => receipt.status).sort()).toEqual([
        "already_stored",
        "stored",
      ]);
      expect(receipts[0].precondition).toBe("current/1");
      expect(receipts[1]).not.toHaveProperty("precondition");
      expect(await (await putArchive(bytes, confirmed, guarded)).json()).toMatchObject({
        status: "already_stored",
        precondition: "current/1",
      });
      await pool.query(
        "UPDATE match_maps SET score_a = NULL, score_b = NULL, completed_at = NULL WHERE id = $1",
        [mapId],
      );
      await pool.query("UPDATE match_demo_imports SET validated_revision = $1 WHERE id = $2", [
        buildEvidenceRevisionForTarget(confirmedTarget),
        confirmed,
      ]);
      // A legal ZIP comment changes the byte identity without changing the manifest.
      const different = new Uint8Array(bytes.length + 1);
      different.set(bytes);
      different[bytes.length - 2] = 1;
      different[bytes.length] = 65;
      expect((await putArchive(different)).status).toBe(409);

      expect((await putArchive(bytes, related)).status).toBe(200);

      observation.queries.length = 0;
      const events = await readRivalHubEvents({ seasonIds: [ids.season] });
      const legacyMap = events.events[0]?.series[0]?.maps.find((map) => map.id === ids.maps[0]);
      expect(legacyMap?.importId).toBe(confirmed);
      expect(legacyMap).not.toHaveProperty("hasArchive");
      expect(importReads()).toHaveLength(1);
      expect(payloadReads()).toHaveLength(0);
      const archiveReads = () =>
        observation.queries.filter(({ sql }) => /from "match_demo_archives"/i.test(sql));
      expect(archiveReads()).toHaveLength(0);

      const withArchiveStatus = await readRivalHubEvents(
        { seasonIds: [ids.season] },
        { includeArchiveStatus: true },
      );
      const maps = withArchiveStatus.events[0]?.series[0]?.maps;
      expect(maps?.map((map) => map.hasArchive)).toEqual([true, false, true, false, false]);
      expect(maps?.find((map) => map.id === ids.maps[2])).toMatchObject({
        importId: related,
        demoSha256: demoHash,
        hasArchive: true,
      });
      expect(maps?.find((map) => map.id === ids.maps[1])).toMatchObject({
        importId: null,
        demoSha256: null,
        hasArchive: false,
      });
      expect(archiveReads()).toHaveLength(1);
      expect(archiveReads()[0]?.sql).toMatch(/^select "import_id" from /i);
      expect(archiveReads()[0]?.params).toEqual(
        expect.arrayContaining([confirmed, related, other, invalid]),
      );
      expect(archiveReads()[0]?.params).toHaveLength(4);

      observation.queries.length = 0;
      const overview = await loadAdminMatchOverview({ seasonSlug: slug });
      expect(overview?.matches[0]?.demoNeedsAttentionCount).toBe(3);
      expect(importReads()).toHaveLength(1);
      expect(payloadReads()).toHaveLength(0);

      observation.queries.length = 0;
      const schedule = await loadAdminMatchOverview({ seasonSlug: slug, view: "schedule" });
      expect(schedule?.matches).toHaveLength(1);
      expect(importReads()).toHaveLength(0);

      observation.queries.length = 0;
      const materials = await loadAdminMatchWorkspace(slug);
      expect(materials?.season.slug).toBe(slug);
      expect(materials).not.toHaveProperty("canGenerate");
      expect(importReads()).toHaveLength(0);
      expect(
        observation.queries.some(({ sql }) =>
          /from "matches"|from "match_maps"|from "match_commentators"/i.test(sql),
        ),
      ).toBe(false);

      observation.queries.length = 0;
      const workbench = await loadAdminMatchWorkbench({ seasonSlug: slug, matchId: ids.match });
      expect(workbench?.demoReviewSummaries?.map((row) => row.importId).sort()).toEqual(
        [related, other, invalid].sort(),
      );
      expect(payloadReads()).toHaveLength(0);
      expect(vi.mocked(loadAdminDemoReview)).not.toHaveBeenCalled();
      expect(personaBoundary.read).not.toHaveBeenCalled();
      expect(workbench?.demoQualitySummaries?.map((row) => row.importId)).toEqual([confirmed]);
      const scope = {
        seasonId: ids.season,
        matchId: ids.match,
        mapId: ids.maps[2]!,
        importId: related,
      };
      vi.mocked(requireSeasonAdmin).mockRejectedValueOnce(new Error("revoked fixture"));
      await expect(readAdminDemoReview(scope)).rejects.toThrow("revoked fixture");
      expect(payloadReads()).toHaveLength(0);
      const detail = await readAdminDemoReview(scope);
      expect(detail.review.importId).toBe(related);
      expect(payloadReads()).toHaveLength(1);
      expect(payloadReads()[0]?.params).toEqual([related]);
      observation.queries.length = 0;
      await expect(readAdminDemoReview({ ...scope, seasonId: randomUUID() })).rejects.toThrow();
      await expect(readAdminDemoReview({ ...scope, importId: confirmed })).rejects.toThrow();
      expect(payloadReads()).toHaveLength(0);

      // The database/fixture is real; only the display dependency failure and
      // canonical-review result are injected. This is failure containment,
      // not evidence of an actual PostgreSQL upsert timeout/concurrency race.
      vi.mocked(loadAdminDemoReview).mockResolvedValueOnce({
        importId: related,
        matchMapId: ids.maps[2]!,
        mapOrder: 3,
        mapName: "de_nuke",
        invalidPayload: false,
        requiresRecheck: false,
        message: "需要处理",
        resolvedCount: 0,
        blockingIssues: ["保留权威检查结果"],
        participants: [
          {
            entryId: ids.entries[0]!,
            observedSteam64: steam64,
            demoName: "fixture",
            teamName: "Alpha",
            state: "confirmable",
            currentPlayer: null,
            retirableIdentityId: null,
            observedSteamProfile: null,
            note: null,
            candidates: [],
          },
        ],
      });
      personaBoundary.read.mockRejectedValueOnce(new Error("upsert timeout"));
      const degraded = await readAdminDemoReview(scope);
      expect(degraded.review).toMatchObject({
        blockingIssues: ["保留权威检查结果"],
        participants: [{ state: "confirmable", observedSteamProfile: null }],
      });

      observation.queries.length = 0;
      const quality = await readAdminDemoQuality({
        seasonId: ids.season,
        matchId: ids.match,
        mapId: ids.maps[0]!,
        importId: confirmed,
      });
      expect(quality.importId).toBe(confirmed);
      expect(payloadReads()).toHaveLength(1);
      expect(payloadReads()[0]?.params[0]).toBe(confirmed);
      expect(quality).not.toHaveProperty("payload");
      observation.queries.length = 0;
      await expect(
        readAdminDemoQuality({
          seasonId: randomUUID(),
          matchId: ids.match,
          mapId: ids.maps[0]!,
          importId: confirmed,
        }),
      ).rejects.toThrow();
      expect(payloadReads()).toHaveLength(0);
      await expect(
        readAdminDemoQuality({
          seasonId: ids.season,
          matchId: ids.match,
          mapId: ids.maps[0]!,
          importId: related,
        }),
      ).rejects.toThrow();
      expect(payloadReads()).toHaveLength(0);

      // Changed official context exposes a confirmed artifact's review entry
      // without downloading it until that entry is explicitly opened.
      await pool.query(
        "UPDATE match_maps SET score_a = 13, score_b = 9, completed_at = now() WHERE id = $1",
        [ids.maps[0]],
      );
      observation.queries.length = 0;
      const staleWorkbench = await loadAdminMatchWorkbench({
        seasonSlug: slug,
        matchId: ids.match,
      });
      expect(staleWorkbench?.demoReviewSummaries?.map((row) => row.importId)).toContain(confirmed);
      expect(staleWorkbench?.demoQualitySummaries?.map((row) => row.importId)).not.toContain(
        confirmed,
      );
      expect(payloadReads()).toHaveLength(0);
      expect(
        (
          await readAdminDemoReview({
            seasonId: ids.season,
            matchId: ids.match,
            mapId: ids.maps[0]!,
            importId: confirmed,
          })
        ).review.importId,
      ).toBe(confirmed);
      expect(payloadReads()).toHaveLength(1);
      expect(payloadReads()[0]?.params).toEqual([confirmed]);
      await pool.query(
        "UPDATE match_maps SET score_a = NULL, score_b = NULL, completed_at = NULL WHERE id = $1",
        [ids.maps[0]],
      );

      observation.queries.length = 0;
      const targets = await resolveAuditTargets([
        { targetType: "match", targetId: ids.match },
        { targetType: "match_map", targetId: ids.maps[0] },
        { targetType: "match_demo_import", targetId: confirmed },
      ]);
      for (const target of Object.values(targets)) expect(target.found).toBe(true);
      expect(targets[auditTargetKey("match", ids.match)]?.label).toBe("Entry 0 vs Entry 1");
      expect(observation.queries.filter(({ sql }) => /from "matches"/i.test(sql))).toHaveLength(1);
      expect(
        observation.queries.filter(({ sql }) => /from "competition_entries"/i.test(sql)),
      ).toHaveLength(1);

      observation.queries.length = 0;
      const lineage = await db.transaction((tx) =>
        resolveDemoImportLineageInTx(tx, {
          matchMapId: ids.maps[0]!,
          demoSha256: demoHash,
          payloadSha256: "0".repeat(64),
        }),
      );
      expect(lineage.sameDemoPredecessor?.id).toBe(confirmed);
      expect(lineage.sameDemoPredecessor).not.toHaveProperty("payload");
      expect(importReads()[0]?.sql).toMatch(/for update$/i);
      expect(payloadReads()).toHaveLength(0);

      observation.queries.length = 0;
      const fanout = await revalidateNeedsAttentionImportsForSteam64({
        seasonId: ids.season,
        steam64,
        actorId: ids.user,
      });
      expect(fanout).toMatchObject({ attempted: 1, remaining: 1, confirmed: 0, failed: 0 });
      expect(payloadReads()).toHaveLength(2);
      expect(
        payloadReads()
          .flatMap((query) => query.params)
          .sort(),
      ).toEqual([related, invalid].sort());
      expect(importReads().some(({ sql }) => sql.includes(" @> "))).toBe(true);

      observation.queries.length = 0;
      const recheck = await revalidateSeasonNeedsAttentionImports({
        seasonId: ids.season,
        actorId: ids.user,
      });
      expect(recheck).toMatchObject({ attempted: 3, remaining: 3, confirmed: 0, failed: 0 });
      expect(payloadReads()).toHaveLength(3);
      expect(
        payloadReads()
          .flatMap((query) => query.params)
          .sort(),
      ).toEqual([related, other, invalid].sort());
      expect(payloadReads().flatMap((query) => query.params)).not.toContain(rejected);
    } finally {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SET LOCAL session_replication_role = replica");
        await client.query("DELETE FROM audit_logs WHERE season_id = $1", [ids.season]);
        await client.query("DELETE FROM match_demo_archives WHERE match_map_id = ANY($1::uuid[])", [
          ids.maps,
        ]);
        await client.query("DELETE FROM match_demo_imports WHERE season_id = $1", [ids.season]);
        await client.query("DELETE FROM dak_pairings WHERE id = $1", [ids.pairing]);
        await client.query("DELETE FROM dak_pairing_intents WHERE id = $1", [ids.pairingIntent]);
        await client.query("DELETE FROM match_maps WHERE match_id = $1", [ids.match]);
        await client.query("DELETE FROM matches WHERE id = $1", [ids.match]);
        await client.query(
          "DELETE FROM competition_entry_representative_changes WHERE entry_id = ANY($1::uuid[])",
          [ids.entries],
        );
        await client.query(
          "DELETE FROM competition_entry_roster_revisions WHERE id = ANY($1::uuid[])",
          [ids.revisions],
        );
        await client.query("DELETE FROM competition_entries WHERE competition_id = $1", [
          ids.season,
        ]);
        await client.query("DELETE FROM seasons WHERE id = $1", [ids.season]);
        await client.query("DELETE FROM users WHERE id = $1", [ids.user]);
        await client.query("COMMIT");
      } finally {
        client.release();
        await pool.end();
      }
    }
  });
});
