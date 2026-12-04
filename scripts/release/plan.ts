import { assertReleaseCapabilities } from "./capability-contract";
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyMigrationRisk, type MigrationRiskLevel } from "../db/migration-risk";

export type ReleasePlanMigrationRisk = MigrationRiskLevel;

export interface ReleaseChangeEntry {
  status: string;
  paths: string[];
}

export interface ReleasePlan {
  releaseSha: string;
  previousReleaseCommit: string;
  changedPaths: string[];
  migrationChanged: boolean;
  migrationRisk: ReleasePlanMigrationRisk;
  storageMutationChanged: boolean;
  requiresMigrationRehearsal: boolean;
  requiresProductionMigration: boolean;
  requiresDbCheckpoint: boolean;
  requiresFullCheckpoint: boolean;
}

export interface BuildReleasePlanOptions {
  cwd?: string;
  releaseSha?: string;
  previousReleaseCommit?: string;
  entries?: readonly ReleaseChangeEntry[];
  migrationContents?: Readonly<Record<string, string | undefined>>;
}

const RELEASE_TIME_CAPABILITIES_PATH = "scripts/release/release-time-capabilities.json";
export function buildReleasePlan(options: BuildReleasePlanOptions = {}): ReleasePlan {
  const cwd = options.cwd ?? process.cwd();
  const releaseSha = resolveCommit(
    cwd,
    options.releaseSha ?? process.env.RIVALHUB_RELEASE_SHA ?? process.env.RELEASE_SHA ?? "HEAD",
    "candidate release commit",
  );
  const previousReleaseCommit = resolveCommit(
    cwd,
    options.previousReleaseCommit ?? process.env.RIVALHUB_PREVIOUS_RELEASE_COMMIT ?? "",
    "previous Production commit",
  );
  if (releaseSha.toLowerCase() === previousReleaseCommit.toLowerCase()) {
    throw new Error("previous Production commit 与 candidate 相同；release plan 拒绝继续。");
  }
  if (!isAncestor(cwd, previousReleaseCommit, releaseSha)) {
    throw new Error("previous Production commit 不在 candidate 的 main 提交链上；release plan 拒绝猜测 baseline。");
  }

  assertReleaseCapabilities(cwd, previousReleaseCommit, releaseSha);

  const entries = options.entries ?? readChangedEntries(cwd, previousReleaseCommit, releaseSha);
  const changedPaths = unique(entries.flatMap((entry) => entry.paths));
  const migrationPaths = unique(changedPaths.filter((path) => path.startsWith("drizzle/migrations/")));
  const migrationChanged = migrationPaths.length > 0;
  const migrationRisk = migrationChanged
    ? resolveMigrationRisk(cwd, releaseSha, entries, migrationPaths, options.migrationContents)
    : "none";
  const storageMutationChanged = readReleaseTimeStorageMutationCapability(cwd, releaseSha);
  return {
    releaseSha,
    previousReleaseCommit,
    changedPaths,
    migrationChanged,
    migrationRisk,
    storageMutationChanged,
    requiresMigrationRehearsal: migrationChanged,
    requiresProductionMigration: migrationChanged,
    requiresDbCheckpoint: migrationRisk === "irreversible",
    requiresFullCheckpoint: storageMutationChanged,
  };
}

function readReleaseTimeStorageMutationCapability(
  cwd: string,
  releaseSha: string,
): boolean {
  let raw: string;
  try {
    raw = readGitFile(cwd, releaseSha, RELEASE_TIME_CAPABILITIES_PATH);
  } catch {
    // A missing declaration is an ambiguous release-time contract; keep the
    // recovery gate conservative instead of assuming no mutation.
    return true;
  }

  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid capabilities");
    const capabilities = value as Record<string, unknown>;
    if (typeof capabilities.storageMutation !== "boolean") throw new Error("invalid storage capability");
    return capabilities.storageMutation;
  } catch {
    // An unreadable or malformed capability declaration must not silently
    // downgrade a release that may write existing Production Storage objects.
    return true;
  }
}

function resolveMigrationRisk(
  cwd: string,
  releaseSha: string,
  entries: readonly ReleaseChangeEntry[],
  migrationPaths: readonly string[],
  migrationContents: Readonly<Record<string, string | undefined>> | undefined,
): ReleasePlanMigrationRisk {
  let sawForwardCompatibleStatement = false;
  let sawSqlMigration = false;
  for (const path of migrationPaths) {
    const entry = entries.find((candidate) => candidate.paths.includes(path));
    if (entry?.status.startsWith("D") || entry?.status.startsWith("R")) return "irreversible";
    if (!path.endsWith(".sql")) continue;
    sawSqlMigration = true;
    const sql = migrationText(cwd, releaseSha, path, migrationContents);
    if (sql === undefined) return "irreversible";
    const summary = classifyMigrationRisk(sql, path);
    if (summary.risk === "irreversible") return "irreversible";
    sawForwardCompatibleStatement ||= summary.risk === "forward-compatible";
  }
  return sawSqlMigration && sawForwardCompatibleStatement ? "forward-compatible" : "irreversible";
}

function migrationText(
  cwd: string,
  releaseSha: string,
  path: string,
  migrationContents: Readonly<Record<string, string | undefined>> | undefined,
): string | undefined {
  if (migrationContents && Object.prototype.hasOwnProperty.call(migrationContents, path)) {
    return migrationContents[path];
  }
  try {
    return readGitFile(cwd, releaseSha, path);
  } catch {
    return undefined;
  }
}

function readChangedEntries(cwd: string, previousReleaseCommit: string, releaseSha: string): ReleaseChangeEntry[] {
  const raw = execFileSync("git", ["diff", "--name-status", "--find-renames=50%", `${previousReleaseCommit}...${releaseSha}`], {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return raw.split("\n").filter(Boolean).map((line) => {
    const fields = line.split("\t");
    return { status: fields[0] ?? "", paths: fields.slice(1).filter(Boolean) };
  });
}

function readGitFile(cwd: string, revision: string, path: string): string {
  return execFileSync("git", ["show", `${revision}:${path}`], {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function resolveCommit(cwd: string, revision: string, label: string): string {
  if (!revision.trim()) throw new Error(`${label} 未设置；release plan 拒绝继续。`);
  try {
    const commit = execFileSync("git", ["rev-parse", "--verify", "--quiet", `${revision}^{commit}`], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (!/^[0-9a-f]{40}$/i.test(commit)) throw new Error("not a commit");
    return commit;
  } catch {
    throw new Error(`${label} 无法解析为 Git commit：${revision}`);
  }
}

function isAncestor(cwd: string, ancestor: string, descendant: string): boolean {
  try {
    execFileSync("git", ["merge-base", "--is-ancestor", ancestor, descendant], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "ignore", "ignore"],
    });
    return true;
  } catch {
    return false;
  }
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)].sort();
}

function output(name: string, value: string | boolean | readonly string[]): void {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;
  const serialized = Array.isArray(value) ? JSON.stringify(value) : String(value);
  appendFileSync(outputPath, `${name}=${serialized}\n`);
}

function cliMain(): void {
  const plan = buildReleasePlan();
  console.log(JSON.stringify(plan, null, 2));
  for (const [key, value] of Object.entries(plan)) output(key, value);
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  try {
    cliMain();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
