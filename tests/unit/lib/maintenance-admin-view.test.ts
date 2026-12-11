import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchLatestReleaseManifest = vi.hoisted(() => vi.fn());

vi.mock("@/lib/maintenance/release-manifest", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/maintenance/release-manifest")>()),
  fetchLatestReleaseManifest,
}));
vi.mock("@/lib/maintenance/readiness", () => ({
  readMaintenanceReadiness: vi.fn(async () => null),
}));

import {
  readMaintenanceAdminView,
  readMaintenanceRequestProgress,
} from "@/lib/maintenance/admin-view";
import type { MaintenanceProtocolState } from "@/lib/maintenance/protocol";

const ORIGINAL_TAG = process.env.RIVALHUB_RELEASE_TAG;

let env: NodeJS.ProcessEnv;

beforeEach(() => {
  fetchLatestReleaseManifest.mockReset();
  fetchLatestReleaseManifest.mockResolvedValue(null);
  process.env.RIVALHUB_RELEASE_TAG = "v2.29.6";
  env = { ...process.env, RIVALHUB_MAINTENANCE_ROOT: "/nonexistent/rivalhub-maintenance" };
});

afterEach(() => {
  if (ORIGINAL_TAG === undefined) delete process.env.RIVALHUB_RELEASE_TAG;
  else process.env.RIVALHUB_RELEASE_TAG = ORIGINAL_TAG;
});

describe("maintenance admin release view", () => {
  it("reads the running version from the build artefact, not a mutable host environment", async () => {
    const view = await readMaintenanceAdminView({ ...env, RIVALHUB_RELEASE_TAG: "v9.9.9" });

    expect(view.release.currentTag).toBe("v2.29.6");
  });

  it("never reaches the remote manifest unless release information is requested", async () => {
    const view = await readMaintenanceAdminView(env, { includeLatestRelease: false });

    expect(fetchLatestReleaseManifest).not.toHaveBeenCalled();
    expect(view.release.manifestConfigured).toBe(true);
    expect(view.release.manifestChecked).toBe(false);
    expect(view.release.latestTag).toBeNull();
    expect(view.release.eligibility).toBeNull();
  });

  it("reports an unreachable manifest instead of an upgrade path", async () => {
    const view = await readMaintenanceAdminView(env, { includeLatestRelease: true });

    expect(fetchLatestReleaseManifest).toHaveBeenCalledTimes(1);
    expect(fetchLatestReleaseManifest).toHaveBeenCalledWith(env, { allowMirrors: true });
    expect(view.release.manifestChecked).toBe(false);
    expect(view.release.eligibility).toBeNull();
  });
});

function protocolWith(status: Record<string, unknown>): MaintenanceProtocolState {
  return {
    available: true,
    status: {
      protocolVersion: 1,
      installed: true,
      workerHeartbeatAt: "2026-12-11T00:00:00Z",
      currentJob: null,
      lastResult: null,
      backupPolicy: null,
      upgradePolicy: null,
      lastBackup: null,
      ageKeyFingerprint: null,
      pendingSetupKeyPath: null,
      ...status,
    },
  };
}

describe("readMaintenanceRequestProgress projects host facts without guessing", () => {
  it("passes the running phase through for the tracked request only", () => {
    const protocol = protocolWith({
      currentJob: { requestId: "req-1", action: "upgrade", phase: "draining" },
    });
    expect(readMaintenanceRequestProgress("req-1", protocol)).toMatchObject({
      state: "running",
      phase: "draining",
    });
    expect(readMaintenanceRequestProgress("req-other", protocol)!.state).toBe("queued");
  });

  it("passes the new result fields through, including trigger and siteState", () => {
    const protocol = protocolWith({
      lastResult: {
        requestId: "req-1",
        action: "upgrade",
        ok: false,
        status: "failed",
        trigger: "auto",
        phase: "preflight",
        siteState: "unchanged",
        summary: "有进行中的比赛，更新已暂缓。",
        rawDetail: "phase=preflight exit=1 upgrade deferred",
        finishedAt: "2026-12-11T03:00:00Z",
      },
    });
    expect(readMaintenanceRequestProgress("req-1", protocol)).toEqual({
      state: "failed",
      detail: "有进行中的比赛，更新已暂缓。",
      phase: "preflight",
      siteState: "unchanged",
      rawDetail: "phase=preflight exit=1 upgrade deferred",
      trigger: "auto",
      finishedAt: "2026-12-11T03:00:00Z",
    });
  });

  it("falls back to unknown siteState for legacy worker results", () => {
    const protocol = protocolWith({
      lastResult: { requestId: "req-1", action: "upgrade", ok: true, summary: "升级完成" },
    });
    const progress = readMaintenanceRequestProgress("req-1", protocol);
    expect(progress!.state).toBe("succeeded");
    expect(progress!.siteState).toBe("unknown");
    expect(progress!.trigger).toBeNull();
  });

  it("never trusts an unrecognised siteState value", () => {
    const protocol = protocolWith({
      lastResult: { requestId: "req-1", ok: false, siteState: "definitely-fine" },
    });
    expect(readMaintenanceRequestProgress("req-1", protocol)!.siteState).toBe("unknown");
  });

  it("does not attribute another request's result to the tracked request", () => {
    const protocol = protocolWith({
      lastResult: { requestId: "req-other", ok: false, summary: "别的请求失败了" },
    });
    expect(readMaintenanceRequestProgress("req-1", protocol)).toMatchObject({
      state: "queued",
    });
  });

  it("ends tracking when the request file is gone and no host fact mentions it", () => {
    const protocol = protocolWith({});
    expect(readMaintenanceRequestProgress("req-1", protocol, false)).toBeNull();
    expect(readMaintenanceRequestProgress("req-1", protocol, true)).toMatchObject({
      state: "queued",
    });
  });

  it("still reports running and finished facts after the request file is consumed", () => {
    const running = protocolWith({
      currentJob: { requestId: "req-1", action: "upgrade", phase: "draining" },
    });
    expect(readMaintenanceRequestProgress("req-1", running, false)).toMatchObject({
      state: "running",
    });
    const finished = protocolWith({
      lastResult: { requestId: "req-1", ok: true, summary: "升级完成" },
    });
    expect(readMaintenanceRequestProgress("req-1", finished, false)).toMatchObject({
      state: "succeeded",
    });
  });
});
