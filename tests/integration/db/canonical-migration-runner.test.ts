import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { migratePostgres, runCanonicalMigrations } from "../../../scripts/db/canonical-migrate";
import { readMigrationLedger } from "../../../scripts/db/migration-ledger";
import { localDatabaseUrl } from "./harness/database";
import { withScratchDatabase } from "./harness/migration-replay";

describe("canonical migration CLI", () => {
  it("commits enum additions, resumes the exact ledger and preserves SQL hashes", async () => {
    await withScratchDatabase("canonical_runner", async (client) => {
      const root = mkdtempSync(join(tmpdir(), "rivalhub-runner-test-"));
      try {
        mkdirSync(join(root, "meta"));
        const databaseUrl = new URL(localDatabaseUrl());
        databaseUrl.pathname = `/${client.database}`;
        const config = join(root, "config.ts");
        writeFileSync(
          config,
          `export default ${JSON.stringify({ dialect: "postgresql", dbCredentials: { url: databaseUrl.toString() } })};`,
        );
        const sql = [
          `CREATE TYPE runner_state AS ENUM ('pending'); CREATE TABLE runner_facts (state runner_state NOT NULL);`,
          `ALTER TYPE runner_state ADD VALUE 'ready';`,
          `INSERT INTO runner_facts VALUES ('ready');`,
        ];
        const entries = sql.map((source, idx) => {
          const tag = `000${idx}_runner`;
          writeFileSync(join(root, `${tag}.sql`), source);
          return { idx, version: "7", when: 1_700_000_000_000 + idx, tag, breakpoints: true };
        });
        const journal = (count: number) =>
          writeFileSync(
            join(root, "meta/_journal.json"),
            JSON.stringify({
              version: "7",
              dialect: "postgresql",
              entries: entries.slice(0, count),
            }),
          );
        journal(2);
        runCanonicalMigrations(config, process.env, root);
        expect((await client.query("SELECT * FROM drizzle.__drizzle_migrations")).rowCount).toBe(2);
        journal(3);
        runCanonicalMigrations(config, process.env, root);
        runCanonicalMigrations(config, process.env, root);
        expect((await client.query("SELECT state FROM runner_facts")).rows).toEqual([
          { state: "ready" },
        ]);
        const ledger = await client.query(
          "SELECT hash, created_at::text AS time FROM drizzle.__drizzle_migrations ORDER BY created_at",
        );
        expect(ledger.rows).toEqual(
          sql.map((source, idx) => ({
            hash: createHash("sha256").update(source).digest("hex"),
            time: String(entries[idx]!.when),
          })),
        );
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    });
  }, 60_000);
});

it("waits on the PostgreSQL session lock before inspecting or replaying the ledger", async () => {
  await withScratchDatabase("canonical_lock", async (client) => {
    const url = new URL(localDatabaseUrl());
    url.pathname = `/${client.database}`;
    const lockKey = "hashtextextended('rivalhub:canonical-migrate', 0)";
    await client.query(`SELECT pg_advisory_lock(${lockKey})`);
    const attempts = Promise.allSettled([
      migratePostgres(url.toString(), "drizzle/migrations"),
      migratePostgres(url.toString(), "drizzle/migrations"),
    ]);
    try {
      await expect
        .poll(
          async () =>
            (
              await client.query(`
        SELECT count(*)::int AS waiters FROM pg_locks
        WHERE database = (SELECT oid FROM pg_database WHERE datname = current_database())
          AND locktype = 'advisory' AND NOT granted
      `)
            ).rows[0].waiters,
        )
        .toBe(2);
      expect(
        (await client.query("SELECT to_regclass('drizzle.__drizzle_migrations') AS ledger")).rows[0]
          .ledger,
      ).toBeNull();
    } finally {
      await client.query(`SELECT pg_advisory_unlock(${lockKey})`);
      const results = await attempts;
      expect(results).toEqual(Array(2).fill({ status: "fulfilled", value: undefined }));
    }
    expect(
      (await client.query("SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations"))
        .rows[0].count,
    ).toBe(readMigrationLedger("drizzle/migrations").length);
    expect(
      (
        await client.query(`
          SELECT count(*)::int AS count
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relrowsecurity
        `)
      ).rows[0].count,
    ).toBe(0);
  });
}, 30_000);
