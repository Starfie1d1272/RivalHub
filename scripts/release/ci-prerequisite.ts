import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

interface WorkflowRun {
  id: number;
  name: string;
  path: string;
  head_sha: string;
  head_branch: string;
  event: string;
  status: string;
  conclusion: string | null;
  run_attempt: number;
}

export async function verifyExactShaCiPrerequisite({
  repository,
  releaseSha,
  releaseTag,
  githubToken,
  pollIntervalMs = 15_000,
  pollTimeoutMs = 900_000,
}: {
  repository: string;
  releaseSha: string;
  releaseTag: string;
  githubToken: string;
  pollIntervalMs?: number;
  pollTimeoutMs?: number;
}) {
  if (!/^[0-9a-f]{40}$/i.test(releaseSha)) throw new Error(`RELEASE_SHA 无效：${releaseSha}`);
  if (!releaseTag.startsWith("v")) throw new Error(`RELEASE_TAG 无效：${releaseTag}`);
  if (!repository.includes("/")) throw new Error(`GITHUB_REPOSITORY 无效：${repository}`);
  if (!githubToken) throw new Error("GH_TOKEN 或 GITHUB_TOKEN 未设置。");

  const deadline = performance.now() + pollTimeoutMs;
  const commandOptions = () => {
    const timeout = Math.ceil(deadline - performance.now());
    if (timeout <= 0) throw new Error(`等待 ${releaseSha} 的 main CI 超时。`);
    return { env: { ...process.env, GH_TOKEN: githubToken }, timeout, encoding: "utf8" as const };
  };
  const runsEndpoint = `repos/${repository}/actions/workflows/ci.yml/runs?head_sha=${releaseSha}&event=push&branch=main`;
  const matches = (run: WorkflowRun) =>
    run.head_sha === releaseSha.toLowerCase() &&
    run.head_branch === "main" &&
    run.event === "push" &&
    run.name === "CI" &&
    run.path === ".github/workflows/ci.yml";

  let run: WorkflowRun | undefined;
  while (!run) {
    const { workflow_runs } = JSON.parse(
      execFileSync("gh", ["api", runsEndpoint], commandOptions()),
    ) as {
      workflow_runs: WorkflowRun[];
    };
    run = workflow_runs.find(matches);
    // The push and tag events can arrive before GitHub indexes the CI run.
    if (!run) await sleep(Math.min(pollIntervalMs, commandOptions().timeout));
  }

  execFileSync(
    "gh",
    [
      "run",
      "watch",
      String(run.id),
      "--repo",
      repository,
      "--exit-status",
      "--compact",
      "--interval",
      "15",
    ],
    {
      ...commandOptions(),
      stdio: "inherit",
    },
  );
  const completed = JSON.parse(
    execFileSync("gh", ["api", `repos/${repository}/actions/runs/${run.id}`], commandOptions()),
  ) as WorkflowRun;
  if (
    completed.id !== run.id ||
    !matches(completed) ||
    completed.status !== "completed" ||
    completed.conclusion !== "success" ||
    !Number.isSafeInteger(completed.run_attempt) ||
    completed.run_attempt < 1
  ) {
    throw new Error(`CI run ${run.id} 缺少 ${releaseSha} 的成功发布证据。`);
  }
  return { runId: completed.id, runAttempt: completed.run_attempt, headSha: completed.head_sha };
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  verifyExactShaCiPrerequisite({
    repository: process.env.GITHUB_REPOSITORY ?? "",
    releaseSha: process.env.RELEASE_SHA ?? "",
    releaseTag: process.env.RELEASE_TAG ?? "",
    githubToken: process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "",
  })
    .then(({ runId, runAttempt, headSha }) => {
      if (process.env.GITHUB_OUTPUT) {
        appendFileSync(
          process.env.GITHUB_OUTPUT,
          `ci_run_id=${runId}\nci_run_attempt=${runAttempt}\nci_head_sha=${headSha}\n`,
        );
      }
    })
    .catch((error: Error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
