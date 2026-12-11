import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchLatestReleaseManifest = vi.hoisted(() => vi.fn());

vi.mock("@/lib/maintenance/release-manifest", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/maintenance/release-manifest")>()),
  fetchLatestReleaseManifest,
}));
vi.mock("@/lib/maintenance/readiness", () => ({
  readMaintenanceReadiness: vi.fn(async () => null),
}));

import { readMaintenanceAdminView } from "@/lib/maintenance/admin-view";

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
