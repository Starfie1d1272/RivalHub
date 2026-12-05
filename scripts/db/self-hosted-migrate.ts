import { join } from "node:path";
import { migratePostgres } from "./canonical-migrate";

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  await migratePostgres(databaseUrl, join(__dirname, "drizzle/migrations"));
  console.log("PostgreSQL migrations are up to date.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "PostgreSQL migration failed.");
  process.exitCode = 1;
});
