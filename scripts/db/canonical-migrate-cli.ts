import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { migratePostgres } from "./canonical-migrate";

/** Protected wrappers validate the target before invoking this child process. */
async function main(): Promise<void> {
  const [configPath, migrationsFolder] = process.argv.slice(2);
  if (!configPath || !migrationsFolder)
    throw new Error("Canonical migration config and folder are required.");
  const { default: config } = await import(pathToFileURL(resolve(configPath)).href);
  if (config?.dialect !== "postgresql" || typeof config?.dbCredentials?.url !== "string") {
    throw new Error("Canonical migration requires a PostgreSQL URL config.");
  }
  await migratePostgres(config.dbCredentials.url, resolve(migrationsFolder));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Canonical migration failed.");
  process.exitCode = 1;
});
