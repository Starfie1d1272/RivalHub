import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const OPS_DIR = join(REPO_ROOT, "scripts/ops");

describe("SPEC-003 host maintenance scripts", () => {
  it("passes bash -n syntax check on all ops scripts", () => {
    const scripts = [
      "backup-common.sh",
      "backup.sh",
      "restore.sh",
      "update.sh",
      "maintenance-worker.sh",
      "install.sh",
      "build-deploy-bundle.sh",
    ];
    for (const script of scripts) {
      const fullPath = join(OPS_DIR, script);
      expect(existsSync(fullPath), `${script} should exist`).toBe(true);
      execFileSync("bash", ["-n", script], { cwd: OPS_DIR, stdio: "pipe" });
    }
  });

  it("semver_ge compares SemVer numerically rather than lexicographically", () => {
    const run = (left: string, right: string): boolean => {
      try {
        execFileSync(
          "bash",
          ["-c", 'source ./backup-common.sh && semver_ge "$1" "$2"', "_", left, right],
          { cwd: OPS_DIR, stdio: "pipe" },
        );
        return true;
      } catch {
        return false;
      }
    };

    expect(run("v2.30.10", "v2.30.2")).toBe(true);
    expect(run("v2.30.2", "v2.30.10")).toBe(false);
    expect(run("v2.30.0", "v2.30.0")).toBe(true);
    expect(run("v2.29.6", "v2.30.0")).toBe(false);
    expect(run("v3.0.0", "v2.99.99")).toBe(true);
  });

  it("read_env_scalar and upsert_env_scalar handle values without executing shell", () => {
    const dir = mkdtempSync(join(tmpdir(), "rivalhub-ops-env-"));
    try {
      const envPath = join(dir, ".env");
      writeFileSync(envPath, 'RIVALHUB_DOMAIN="match.example.org"\nSMTP_HOST=\n', { mode: 0o600 });

      const out = execFileSync(
        "bash",
        [
          "-c",
          'source ./backup-common.sh; upsert_env_scalar "$1" RIVALHUB_BACKUP_LOCAL_COPIES 7; read_env_scalar "$1" RIVALHUB_DOMAIN; read_env_scalar "$1" RIVALHUB_BACKUP_LOCAL_COPIES',
          "_",
          envPath,
        ],
        { cwd: OPS_DIR, encoding: "utf8" },
      );
      expect(out.trim().split("\n")).toEqual(["match.example.org", "7"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("set_maintenance_lock and clear_maintenance_lock manage public lock atomically", () => {
    const dir = mkdtempSync(join(tmpdir(), "rivalhub-ops-lock-"));
    try {
      execFileSync(
        "bash",
        [
          "-c",
          'source ./backup-common.sh; set_maintenance_lock "$1" upgrade draining "draining test"',
          "_",
          dir,
        ],
        { cwd: OPS_DIR, stdio: "pipe" },
      );
      expect(existsSync(join(dir, "public/active"))).toBe(true);
      const notice = JSON.parse(readFileSync(join(dir, "public/maintenance.json"), "utf8"));
      expect(notice).toMatchObject({
        active: true,
        action: "upgrade",
        phase: "draining",
        message: "draining test",
      });

      execFileSync(
        "bash",
        ["-c", 'source ./backup-common.sh; clear_maintenance_lock "$1"', "_", dir],
        { cwd: OPS_DIR, stdio: "pipe" },
      );
      expect(existsSync(join(dir, "public/active"))).toBe(false);
      const cleared = JSON.parse(readFileSync(join(dir, "public/maintenance.json"), "utf8"));
      expect(cleared.active).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("release-compatibility.json matches Release Manifest v2 lower-bound contract", () => {
    const compat = JSON.parse(readFileSync(join(OPS_DIR, "release-compatibility.json"), "utf8"));
    expect(compat.minAutoUpgradeFrom).toMatch(/^v\d+\.\d+\.\d+$/);
    expect(compat.backwardCompatibleSince).toMatch(/^v\d+\.\d+\.\d+$/);
    expect(compat.upgradeNotice === null || typeof compat.upgradeNotice === "string").toBe(true);
  });

  it("Caddyfile uses explicit route block with maintenance lock before reverse_proxy", () => {
    const caddy = readFileSync(join(REPO_ROOT, "Caddyfile"), "utf8");
    const routeIdx = caddy.indexOf("route {");
    const lockIdx = caddy.indexOf("@maintenance_active");
    const proxyIdx = caddy.indexOf("reverse_proxy rivalhub:3000");
    expect(routeIdx).toBeGreaterThan(-1);
    expect(lockIdx).toBeGreaterThan(routeIdx);
    expect(proxyIdx).toBeGreaterThan(lockIdx);
    expect(caddy).toContain("application/problem+json");
  });

  it("install.sh strips bundle root, persists pending age key early, and supports --force-during-match", () => {
    const installScript = readFileSync(join(OPS_DIR, "install.sh"), "utf8");
    expect(installScript).toContain("--strip-components=1");
    expect(installScript).toContain("__RIVALHUB_ROOT_DIR__");
    expect(installScript).toContain("setup_token_consumed_at = NULL");
    expect(installScript).toContain("--force-during-match");
    expect(installScript).toContain("pending-setup-age.key");
  });

  it("update.sh checks readiness and in-flight counters separately in wait_for_drain", () => {
    const updateScript = readFileSync(join(OPS_DIR, "update.sh"), "utf8");
    expect(updateScript).toContain(".ready // false");
    expect(updateScript).toContain("inFlightSchedulerJobs");
    expect(updateScript).toContain("inFlightMatchAdmissions");
  });

  it("maintenance-worker.sh never overrides SQL heredocs with </dev/null", () => {
    const workerScript = readFileSync(join(OPS_DIR, "maintenance-worker.sh"), "utf8");
    expect(workerScript).not.toMatch(/<<'SQL'\s*<\/dev\/null/);
    expect(workerScript).toContain("rivalhub_pre_restore");
  });

  it("update.sh reports readiness failures with HTTP diagnostics instead of swallowing them", () => {
    const updateScript = readFileSync(join(OPS_DIR, "update.sh"), "utf8");
    expect(updateScript).not.toContain("readiness_json 2>/dev/null");
    expect(updateScript).toContain("readiness HTTP ");
    expect(updateScript).toContain("could not read application readiness");
  });

  it("update.sh creates the snapshot only after drain and prunes only complete snapshots", () => {
    const updateScript = readFileSync(join(OPS_DIR, "update.sh"), "utf8");
    const drainIdx = updateScript.indexOf("if ! wait_for_drain; then");
    const snapIdx = updateScript.indexOf('snap="$(mktemp');
    expect(drainIdx).toBeGreaterThan(-1);
    expect(snapIdx).toBeGreaterThan(drainIdx);
    expect(updateScript).toContain('[[ -f "$dir/database.tar.age" ]] || continue');
  });

  it("update.sh rollback restores managed files through sync_managed", () => {
    const updateScript = readFileSync(join(OPS_DIR, "update.sh"), "utf8");
    const rollbackIdx = updateScript.indexOf("rollback_to_previous()");
    const syncIdx = updateScript.indexOf('sync_managed "$snap"', rollbackIdx);
    expect(rollbackIdx).toBeGreaterThan(-1);
    expect(syncIdx).toBeGreaterThan(rollbackIdx);
  });

  it("update.sh publishes a minimal result file with truthful siteState", () => {
    const updateScript = readFileSync(join(OPS_DIR, "update.sh"), "utf8");
    expect(updateScript).toContain("RIVALHUB_RESULT_FILE");
    expect(updateScript).toContain(
      "{status: $status, phase: $phase, siteState: $siteState, summary: $summary, rawDetail: $rawDetail}",
    );
    for (const state of ["unchanged", "recovered", "maintenance"]) {
      expect(updateScript).toContain(`site_state=${state}`);
    }
  });

  it("maintenance-worker.sh shares one result writer; only auto noop keeps the previous record", () => {
    const workerScript = readFileSync(join(OPS_DIR, "maintenance-worker.sh"), "utf8");
    expect(workerScript).toContain("run_update_with_result manual");
    expect(workerScript).toContain("run_update_with_result auto");
    expect(workerScript).toContain('if [[ "$trigger" == auto ]]; then return 0; fi');
    expect(workerScript).toContain("RIVALHUB_RESULT_FILE=");
    // Failed results keep bounded tail diagnostics; the job is published before
    // the request file is consumed so observers never see a vanished request.
    expect(workerScript).toContain("cut -c1-400");
    const procIdx = workerScript.indexOf("process_requests()");
    const publishIdx = workerScript.indexOf('write_worker_status "$job_json"', procIdx);
    const consumeIdx = workerScript.indexOf('rm -f -- "$req_file"', publishIdx);
    expect(publishIdx).toBeGreaterThan(procIdx);
    expect(consumeIdx).toBeGreaterThan(publishIdx);
  });

  it("update.sh names every critical failure and protects a stopped site", () => {
    const updateScript = readFileSync(join(OPS_DIR, "update.sh"), "utf8");
    for (const reason of [
      "failed to create the pre-upgrade encrypted backup",
      "could not install the target deployment files",
      "target Compose configuration is invalid",
      "database migration failed",
      "could not start the upgraded instance",
    ]) {
      expect(updateScript).toContain(`fail '${reason}'`);
    }
    // Drain failures distinguish unreadable readiness from busy counters.
    expect(updateScript).toContain('fail "could not read application readiness: $drain_error"');
    // A stopped site is never told to retry; restore failure never claims recovery.
    expect(updateScript).toContain("站点已停机保护，本次维护未能恢复网站");
    expect(updateScript).toContain("旧版本部署文件恢复失败，站点已停机保护");
    const rollbackIdx = updateScript.indexOf("rollback_to_previous()");
    const caddyIdx = updateScript.indexOf("--force-recreate caddy", rollbackIdx);
    const probeIdx = updateScript.indexOf("probe health", rollbackIdx);
    expect(caddyIdx).toBeGreaterThan(rollbackIdx);
    expect(probeIdx).toBeGreaterThan(caddyIdx);
  });

  it("both Caddy entrypoints block the internal maintenance API from public traffic", () => {
    for (const path of ["Caddyfile", "scripts/ops/host-caddy-maintenance.snippet"]) {
      expect(readFileSync(join(REPO_ROOT, path), "utf8")).toContain(
        "respond /api/internal/maintenance/* 404",
      );
    }
  });

  it("oci-smoke.sh exercises the internal readiness route with a real deployment token", () => {
    const smokeScript = readFileSync(join(REPO_ROOT, "scripts/ci/oci-smoke.sh"), "utf8");
    expect(smokeScript).toContain("RIVALHUB_MAINTENANCE_TOKEN");
    expect(smokeScript).toContain("maintenance/readiness");
    expect(smokeScript).toContain("wrong-token");
  });
});
