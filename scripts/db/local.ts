import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { assertLocalDatabaseUrl, buildLocalAppEnvironment } from "./local-environment";
import { acquireLocalVerificationLock } from "./local-lock";
import { replayActiveMigrationChain } from "./migration-replay";
import { preparePg17Database } from "./prepare-pg17";

const projectRoot = resolve(process.cwd());
const binSuffix = process.platform === "win32" ? ".cmd" : "";
const tsxBin = resolve(projectRoot, `node_modules/.bin/tsx${binSuffix}`);
const nextBin = resolve(projectRoot, `node_modules/.bin/next${binSuffix}`);
const playwrightBin = resolve(projectRoot, `node_modules/.bin/playwright${binSuffix}`);

function localDatabaseUrl(): string {
  return assertLocalDatabaseUrl(
    process.env.RIVALHUB_LOCAL_DATABASE_URL,
    "RIVALHUB_LOCAL_DATABASE_URL",
  );
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2).filter((arg) => arg !== "--");
  if (command === "cleanup-e2e") {
    cleanupLocalE2E();
    return;
  }

  const databaseUrl = localDatabaseUrl();
  const env = buildLocalAppEnvironment(databaseUrl);
  switch (command) {
    case "dev":
      run(nextBin, ["dev", ...args], { env });
      return;
    case "build":
      run(nextBin, ["build", ...args], { env: { ...env, NODE_ENV: "production" } });
      return;
    case "test-integration":
      run(tsxBin, ["scripts/db/pg17-integration.ts", ...args], { env });
      return;
    case "verify":
      run(tsxBin, ["scripts/db/verify-db.ts"], { env });
      return;
    case "test-e2e": {
      const unlock = acquireLocalVerificationLock(command);
      try {
        runLocalE2E(args);
      } finally {
        unlock();
      }
      return;
    }
    case "migrate":
    case "seed":
    case "bootstrap": {
      const unlock = acquireLocalVerificationLock(command);
      try {
        await preparePg17Database(databaseUrl);
        if (command !== "seed") replayActiveMigrationChain(databaseUrl, env);
        if (command !== "migrate") {
          run(tsxBin, ["scripts/seed.ts"], { env });
          run(tsxBin, ["scripts/db/seed-local-fixtures.ts"], { env });
          run(tsxBin, ["scripts/db/verify-db.ts"], { env });
        }
      } finally {
        unlock();
      }
      return;
    }
    default:
      throw new Error(
        "可用命令为 dev、build、migrate、seed、bootstrap、verify、test-integration、test-e2e。",
      );
  }
}

function runLocalE2E(args: readonly string[]): void {
  const env = buildLocalAppEnvironment(localDatabaseUrl());
  const artifactDirectory = resolve(projectRoot, ".agent-tmp");
  const attemptDirectory = resolve(artifactDirectory, "e2e-attempts");
  mkdirSync(artifactDirectory, { recursive: true });
  mkdirSync(attemptDirectory, { recursive: true });
  env.RIVALHUB_E2E_AUTH_BOOTSTRAP = "1";
  env.RIVALHUB_E2E_ARTIFACT_DIR = attemptDirectory;
  let testFailure: unknown;
  let cleanupFailure: unknown;
  try {
    run(playwrightBin, ["test", ...args], { env });
  } catch (error) {
    testFailure = error;
  } finally {
    try {
      cleanupLocalE2E(env);
    } catch (error) {
      cleanupFailure = error;
    }
  }
  if (testFailure) throw testFailure;
  if (cleanupFailure) throw cleanupFailure;
}

/** Retry only fixture manifests owned by this local E2E workspace after interrupted teardown. */
function cleanupLocalE2E(environment?: NodeJS.ProcessEnv): void {
  const attemptDirectory = resolve(projectRoot, ".agent-tmp/e2e-attempts");
  if (!existsSync(attemptDirectory)) return;
  const manifests = readdirSync(attemptDirectory, { withFileTypes: true }).filter(
    (entry) => entry.isFile() && entry.name.endsWith(".credentials.json"),
  );
  if (!manifests.length) return;
  const env = environment ?? buildLocalAppEnvironment(localDatabaseUrl());
  let cleanupFailure: unknown;
  for (const { name } of manifests) {
    const scenarioId = name.slice(0, -".credentials.json".length);
    try {
      run(
        tsxBin,
        [
          "scripts/db/major-browser-fixture.ts",
          "cleanup",
          scenarioId,
          resolve(attemptDirectory, name),
        ],
        { env },
      );
      rmSync(resolve(attemptDirectory, name), { force: true });
    } catch (error) {
      cleanupFailure ??= error;
    }
  }
  if (cleanupFailure) throw cleanupFailure;
}

function run(
  executable: string,
  args: readonly string[],
  options: { env: NodeJS.ProcessEnv },
): void {
  const result = spawnSync(executable, [...args], {
    cwd: projectRoot,
    stdio: "inherit",
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`${executable} ${args.join(" ")} failed (${result.signal ?? result.status}).`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
