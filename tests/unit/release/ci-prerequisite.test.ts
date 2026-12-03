import { execFileSync } from "node:child_process";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifyExactShaCiPrerequisite } from "../../../scripts/release/ci-prerequisite";

vi.mock("node:child_process", () => ({ execFileSync: vi.fn() }));

const gh = vi.mocked(execFileSync);
const options = {
  repository: "Starfie1d1272/RivalHub",
  releaseSha: "0123456789abcdef0123456789abcdef01234567",
  releaseTag: "v2.9.0",
  githubToken: "fake-token",
  pollIntervalMs: 0,
};
const queuedRun = {
  id: 103,
  name: "CI",
  head_branch: "main",
  head_sha: options.releaseSha,
  path: ".github/workflows/ci.yml",
  event: "push",
  status: "queued",
  conclusion: null,
  run_attempt: 1,
};
const list = (...runs: object[]) => JSON.stringify({ workflow_runs: runs });

beforeEach(() => gh.mockReset());

describe("release CI prerequisite", () => {
  it("waits for the canonical run to appear and publishes its successful attempt", async () => {
    gh.mockReturnValueOnce(
      list(
        { ...queuedRun, id: 101, head_sha: "a".repeat(40) },
        { ...queuedRun, id: 102, event: "pull_request" },
      ),
    );
    gh.mockReturnValueOnce(list(queuedRun));
    gh.mockReturnValueOnce(Buffer.alloc(0));
    gh.mockReturnValueOnce(
      JSON.stringify({
        ...queuedRun,
        status: "completed",
        conclusion: "success",
        run_attempt: 2,
      }),
    );

    await expect(verifyExactShaCiPrerequisite(options)).resolves.toEqual({
      runId: 103,
      runAttempt: 2,
      headSha: options.releaseSha,
    });
    expect(gh.mock.calls.map(([, args]) => args?.slice(0, 3))).toEqual([
      [
        "api",
        `repos/${options.repository}/actions/workflows/ci.yml/runs?head_sha=${options.releaseSha}&event=push&branch=main`,
      ],
      ["api", expect.any(String)],
      ["run", "watch", "103"],
      ["api", `repos/${options.repository}/actions/runs/103`],
    ]);
    expect(gh.mock.calls[2][1]).toContain("--exit-status");
  });

  it("blocks release when the watcher exits unsuccessfully", async () => {
    gh.mockReturnValueOnce(list(queuedRun));
    gh.mockImplementationOnce(() => {
      throw new Error("gh run watch exited with status 1");
    });

    await expect(verifyExactShaCiPrerequisite(options)).rejects.toThrow("exited with status 1");
    expect(gh).toHaveBeenCalledTimes(2);
  });

  it("checks the final conclusion before accepting evidence", async () => {
    gh.mockReturnValueOnce(list(queuedRun));
    gh.mockReturnValueOnce(Buffer.alloc(0));
    gh.mockReturnValueOnce(
      JSON.stringify({ ...queuedRun, status: "completed", conclusion: "cancelled" }),
    );

    await expect(verifyExactShaCiPrerequisite(options)).rejects.toThrow("缺少");
  });
});
