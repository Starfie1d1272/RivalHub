import { Pool } from "pg";
import { assertLocalDatabaseUrl } from "./local-environment";
import { isMigrationLedgerPrefix, readMigrationLedger } from "./migration-ledger";

async function main(): Promise<void> {
  const pool = new Pool({
    connectionString: assertLocalDatabaseUrl(process.env.DATABASE_URL),
    ssl: false,
    max: 1,
  });
  try {
    const expected = readMigrationLedger();
    const { rows } = await pool.query<{ hash: string; when: string }>(
      'SELECT hash, created_at::text AS "when" FROM drizzle.__drizzle_migrations ORDER BY created_at',
    );
    const actual = rows.map((row) => ({ hash: row.hash, when: Number(row.when) }));
    if (actual.length !== expected.length || !isMigrationLedgerPrefix(actual, expected)) {
      throw new Error("Drizzle migration ledger does not match the active migration chain.");
    }
    const fixture = await pool.query(
      "SELECT id FROM public.seasons WHERE slug = 'local-major-2027'",
    );
    if (fixture.rowCount !== 1) throw new Error("Expected one local Major fixture.");
    console.log(
      `PostgreSQL verification passed: ${expected.length} migrations and the local Major fixture.`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
