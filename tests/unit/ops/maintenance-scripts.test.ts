import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = resolve(process.cwd());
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
      execFileSync("bash", ["-n", fullPath], { stdio: "pipe" });
    }
  });

  it("semver_ge compares SemVer numerically rather than lexicographically", () => {
    const run = (left: string, right: string): boolean => {
      try {
        execFileSync(
          "bash",
          [
            "-c",
            'source "$1" && semver_ge "$2" "$3"',
            "_",
            join(OPS_DIR, "backup-common.sh"),
            left,
            right,
          ],
          { stdio: "pipe" },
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
          'source "$1"; upsert_env_scalar "$2" RIVALHUB_BACKUP_LOCAL_COPIES 7; read_env_scalar "$2" RIVALHUB_DOMAIN; read_env_scalar "$2" RIVALHUB_BACKUP_LOCAL_COPIES',
          "_",
          join(OPS_DIR, "backup-common.sh"),
          envPath,
        ],
        { encoding: "utf8" },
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
          'source "$1"; set_maintenance_lock "$2" upgrade draining "draining test"',
          "_",
          join(OPS_DIR, "backup-common.sh"),
          dir,
        ],
        { stdio: "pipe" },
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
        [
          "-c",
          'source "$1"; clear_maintenance_lock "$2"',
          "_",
          join(OPS_DIR, "backup-common.sh"),
          dir,
        ],
        { stdio: "pipe" },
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
});
