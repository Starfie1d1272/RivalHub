import { describe, expect, it, vi } from "vitest";
import { loadConfig } from "../../../tools/rivalhub-mcp/config.mjs";
import { SshRunner } from "../../../tools/rivalhub-mcp/ssh.mjs";
import { getToolDefinitions, handleToolCall } from "../../../tools/rivalhub-mcp/tools.mjs";

function createMockSsh(overrides = {}) {
  return {
    run: vi.fn(async () => ({
      code: 0,
      signal: null,
      stdout: "",
      stderr: "",
      stdoutTruncated: false,
      stderrTruncated: false,
    })),
    runOrThrow: vi.fn(async () => ({
      code: 0,
      signal: null,
      stdout: "",
      stderr: "",
      stdoutTruncated: false,
      stderrTruncated: false,
    })),
    findOptionalServiceContainer: vi.fn(async () => null),
    findServiceContainer: vi.fn(async (service) => `rivalhub-${service}-1`),
    getDeployDir: vi.fn(async () => "/opt/rivalhub"),
    runPsql: vi.fn(async (_sql, opts) =>
      opts?.returnMeta ? { stdout: "[]", stdoutTruncated: false } : "",
    ),
    ...overrides,
  };
}

describe("rivalhub-mcp config", () => {
  it("parses caddyMode, readOnly, and explicit appBaseUrl", () => {
    const cfg = loadConfig({
      RIVALHUB_SSH_HOST: "10.0.0.1",
      RIVALHUB_CADDY_MODE: "container",
      RIVALHUB_READ_ONLY: "1",
      RIVALHUB_APP_URL: "http://127.0.0.1:4000/",
    });
    expect(cfg.sshHost).toBe("10.0.0.1");
    expect(cfg.caddyMode).toBe("container");
    expect(cfg.readOnly).toBe(true);
    expect(cfg.appBaseUrl).toBe("http://127.0.0.1:4000");
    expect(cfg.hasExplicitAppUrl).toBe(true);
  });

  it("defaults to auto caddyMode and readOnly=false", () => {
    const cfg = loadConfig({});
    expect(cfg.caddyMode).toBe("auto");
    expect(cfg.readOnly).toBe(false);
    expect(cfg.hasExplicitAppUrl).toBe(false);
  });
});

describe("rivalhub-mcp SshRunner cache", () => {
  it("caches service containers independently by serviceName", async () => {
    const runner = new SshRunner(loadConfig({}));
    runner.runOrThrow = vi.fn(async (cmd) => {
      if (cmd.includes("service=rivalhub")) return { stdout: "proj-rivalhub-1\n" };
      if (cmd.includes("service=caddy")) return { stdout: "proj-caddy-1\n" };
      return { stdout: "" };
    });

    const app = await runner.findServiceContainer("rivalhub");
    const caddy = await runner.findServiceContainer("caddy");
    expect(app).toBe("proj-rivalhub-1");
    expect(caddy).toBe("proj-caddy-1");
    expect(runner.runOrThrow).toHaveBeenCalledTimes(2);
    expect(await runner.findServiceContainer("caddy")).toBe("proj-caddy-1");
    expect(runner.runOrThrow).toHaveBeenCalledTimes(2);
  });
});

describe("rivalhub-mcp tools", () => {
  it("filters write tools when readOnly is enabled", async () => {
    const cfg = loadConfig({ RIVALHUB_READ_ONLY: "true" });
    const names = getToolDefinitions(cfg).map((t) => t.name);
    expect(names).toContain("db_query");
    expect(names).toContain("ops_logs");
    expect(names).not.toContain("db_execute");
    expect(names).not.toContain("ops_shell");

    const ssh = createMockSsh();
    await expect(handleToolCall("ops_shell", { command: "id" }, ssh, cfg)).rejects.toThrow(
      /disabled in read-only mode/i,
    );
  });

  it("uses SQL-only -c execution with readOnlySession and rejects non-read-only or superuser db_query", async () => {
    const cfg = loadConfig({});
    const ssh = createMockSsh();

    await expect(
      handleToolCall("db_query", { sql: "SELECT 1", as_superuser: true }, ssh, cfg),
    ).rejects.toThrow(/as_superuser/i);

    await expect(
      handleToolCall("db_query", { sql: "DELETE FROM users" }, ssh, cfg),
    ).rejects.toThrow(/only allows SELECT/i);

    const out = await handleToolCall("db_query", { sql: "SELECT 1" }, ssh, cfg);
    expect(JSON.parse(out).rows).toEqual([]);
    expect(ssh.runPsql).toHaveBeenCalledWith(
      expect.stringContaining("SELECT COALESCE(json_agg(row_to_json(_q)), '[]'::json)::text"),
      expect.objectContaining({
        useCommandFlag: true,
        readOnlySession: true,
        statementTimeoutMs: 15_000,
      }),
    );
  });

  it("handles empty db_list_tables results cleanly with COALESCE", async () => {
    const cfg = loadConfig({});
    const ssh = createMockSsh({
      runPsql: vi.fn(async () => "[]\n"),
    });

    const out = await handleToolCall("db_list_tables", { filter: "nonexistent" }, ssh, cfg);
    expect(JSON.parse(out)).toEqual({ schema: "public", count: 0, tables: [] });
    expect(ssh.runPsql.mock.calls[0][0]).toContain(
      "COALESCE(json_agg(row_to_json(t)), '[]'::json)",
    );
  });

  it("returns a clear error when db_query output is truncated at 512 KiB", async () => {
    const cfg = loadConfig({});
    const ssh = createMockSsh({
      runPsql: vi.fn(async () => ({ stdout: '[{"a":1', stdoutTruncated: true })),
    });

    await expect(
      handleToolCall("db_query", { sql: "SELECT * FROM match_demo_archives" }, ssh, cfg),
    ).rejects.toThrow(/512 KiB/i);
  });

  it("validates strict boolean arguments in db_execute", async () => {
    const cfg = loadConfig({});
    const ssh = createMockSsh();

    await expect(
      handleToolCall("db_execute", { sql: "SELECT 1", dry_run: "false" }, ssh, cfg),
    ).rejects.toThrow(/expected boolean/i);

    await expect(
      handleToolCall("db_execute", { sql: "SELECT 1", as_superuser: "false" }, ssh, cfg),
    ).rejects.toThrow(/expected boolean/i);
  });

  it("supports bundled Caddy container mode for logs, reload, and app_api_request", async () => {
    const cfg = loadConfig({ RIVALHUB_CADDY_MODE: "auto" });
    const ssh = createMockSsh({
      findOptionalServiceContainer: vi.fn(async (svc) => (svc === "caddy" ? "rh-caddy-1" : null)),
      findServiceContainer: vi.fn(async (svc) => `rh-${svc}-1`),
      runOrThrow: vi.fn(async () => ({ stdout: "line1\nERROR boom\n", stderr: "" })),
    });

    const logOut = await handleToolCall("ops_logs", { service: "caddy", grep: "error" }, ssh, cfg);
    expect(logOut).toBe("ERROR boom");
    expect(ssh.runOrThrow.mock.calls[0][0]).toContain("docker logs");
    expect(ssh.runOrThrow.mock.calls[0][0]).toContain("rh-caddy-1");

    await handleToolCall("ops_service_action", { action: "reload_caddy" }, ssh, cfg);
    expect(ssh.runOrThrow.mock.calls[1][0]).toContain("caddy reload");

    await handleToolCall("app_api_request", { path: "/api/health" }, ssh, cfg);
    expect(ssh.runOrThrow.mock.calls[2][0]).toContain("docker exec -i 'rh-rivalhub-1' node -e");
  });

  it("supports host Caddy mode when no caddy container exists", async () => {
    const cfg = loadConfig({ RIVALHUB_CADDY_MODE: "auto" });
    const ssh = createMockSsh({
      findOptionalServiceContainer: vi.fn(async () => null),
      runOrThrow: vi.fn(async () => ({ stdout: "active\n", stderr: "" })),
    });

    await handleToolCall("ops_logs", { service: "caddy" }, ssh, cfg);
    expect(ssh.runOrThrow.mock.calls[0][0]).toContain("journalctl -u caddy");

    await handleToolCall("ops_service_action", { action: "reload_caddy" }, ssh, cfg);
    expect(ssh.runOrThrow.mock.calls[1][0]).toContain("systemctl reload caddy");
  });

  it("runs official scripts/ops/backup.sh in ops_backup", async () => {
    const cfg = loadConfig({});
    const ssh = createMockSsh({
      runOrThrow: vi.fn(async () => ({ stdout: "backup ok", stderr: "" })),
    });

    const out = await handleToolCall(
      "ops_backup",
      { output_path: "/backups/out.tar.age" },
      ssh,
      cfg,
    );
    expect(out).toBe("backup ok");
    expect(ssh.runOrThrow.mock.calls[0][0]).toContain("bash scripts/ops/backup.sh");
    expect(ssh.runOrThrow.mock.calls[0][0]).toContain("/backups/out.tar.age");
  });

  it("returns isError=true for non-zero exit codes in ops_shell and app_container_exec", async () => {
    const cfg = loadConfig({});
    const ssh = createMockSsh({
      run: vi.fn(async () => ({ code: 2, stdout: "", stderr: "boom" })),
    });

    const shellRes = await handleToolCall("ops_shell", { command: "false" }, ssh, cfg);
    expect(shellRes.isError).toBe(true);
    expect(JSON.parse(shellRes.text).exit_code).toBe(2);

    const execRes = await handleToolCall("app_container_exec", { command: "false" }, ssh, cfg);
    expect(execRes.isError).toBe(true);
    expect(JSON.parse(execRes.text).exit_code).toBe(2);
  });

  it("marks app_api_request as destructive in tool annotations", () => {
    const apiTool = getToolDefinitions(loadConfig({})).find((t) => t.name === "app_api_request");
    expect(apiTool?.annotations?.destructiveHint).toBe(true);
  });
});
