import { shellQuote } from "./ssh.mjs";

const IDENTIFIER_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const ALLOWED_HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const ALLOWED_LOG_SERVICES = new Set(["rivalhub", "postgres", "caddy"]);

function assertIdentifier(value, label) {
  if (typeof value !== "string" || !IDENTIFIER_PATTERN.test(value)) {
    throw new Error(`Invalid ${label}: ${String(value)}`);
  }
  return value;
}

function sqlLiteral(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function clampInt(value, fallback, min, max) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === "boolean") {
    throw new Error(`Expected integer, received boolean: ${String(value)}`);
  }
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Expected integer, received: ${String(value)}`);
  }
  return Math.max(min, Math.min(max, parsed));
}

function parseStrictBoolean(value, label, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "boolean") {
    throw new Error(`Invalid ${label}: expected boolean, received ${typeof value}`);
  }
  return value;
}

function stripTrailingSemicolons(sql) {
  return String(sql)
    .trim()
    .replace(/;+\s*$/, "");
}

function hasEmbeddedSemicolonOutsideQuotes(sql) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'" && !inDouble) {
      if (inSingle && sql[i + 1] === "'") {
        i += 1;
        continue;
      }
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (ch === ";" && !inSingle && !inDouble) {
      return true;
    }
  }
  return false;
}

function assertSafeReadOnlyQuery(sql) {
  const cleaned = stripTrailingSemicolons(sql);
  if (!cleaned) {
    throw new Error("sql is required");
  }
  if (/^\s*\\/m.test(cleaned)) {
    throw new Error("psql meta-commands (lines starting with '\\') are not allowed in db_query");
  }
  if (hasEmbeddedSemicolonOutsideQuotes(cleaned)) {
    throw new Error("db_query only accepts a single SQL statement without embedded semicolons");
  }
  if (!/^\s*(SELECT|WITH|EXPLAIN|SHOW)\b/i.test(cleaned)) {
    throw new Error("db_query only allows SELECT, WITH, EXPLAIN, or SHOW statements");
  }
  return cleaned;
}

async function resolveCaddyMode(ssh, config, options) {
  if (config.caddyMode === "container" || config.caddyMode === "host") {
    return config.caddyMode;
  }
  const caddyContainer = await ssh.findOptionalServiceContainer("caddy", false, options);
  return caddyContainer ? "container" : "host";
}

function buildContainerHttpScript(method, path, headers, hasBody) {
  const payload = JSON.stringify({ method, path, headers, hasBody });
  return [
    `const cfg = ${payload};`,
    `const chunks = [];`,
    `const run = async () => {`,
    `  let body;`,
    `  if (cfg.hasBody) {`,
    `    for await (const c of process.stdin) chunks.push(c);`,
    `    body = Buffer.concat(chunks);`,
    `  }`,
    `  const res = await fetch("http://127.0.0.1:3000" + cfg.path, {`,
    `    method: cfg.method,`,
    `    headers: cfg.headers,`,
    `    body,`,
    `    signal: AbortSignal.timeout(20000),`,
    `  });`,
    `  const text = await res.text();`,
    `  process.stdout.write(text + "\\nHTTP_STATUS:" + res.status);`,
    `};`,
    `run().catch((err) => { console.error(err?.message || String(err)); process.exit(1); });`,
  ].join(" ");
}

async function executeAppRequest(ssh, config, { method, path, headers = {}, body = "" }, options) {
  const caddyMode = await resolveCaddyMode(ssh, config, options);
  const useContainer = caddyMode === "container" && !config.hasExplicitAppUrl;

  if (useContainer) {
    const container = await ssh.findServiceContainer("rivalhub", false, options);
    const script = buildContainerHttpScript(method, path, headers, body.length > 0);
    const cmd = `docker exec -i ${shellQuote(container)} node -e ${shellQuote(script)}`;
    const { stdout } = await ssh.runOrThrow(cmd, {
      stdin: body,
      timeoutMs: 25_000,
      signal: options.signal,
    });
    return stdout.trim();
  }

  const url = `${config.appBaseUrl}${path}`;
  const curlParts = ["curl", "-sS", "--max-time", "20", "-X", shellQuote(method)];
  for (const [k, v] of Object.entries(headers)) {
    curlParts.push("-H", shellQuote(`${k}: ${v}`));
  }
  if (body.length > 0) {
    curlParts.push("--data-binary", "@-");
  }
  curlParts.push("-w", shellQuote("\nHTTP_STATUS:%{http_code}"), shellQuote(url));
  const { stdout } = await ssh.runOrThrow(curlParts.join(" "), {
    stdin: body,
    timeoutMs: 25_000,
    signal: options.signal,
  });
  return stdout.trim();
}

export const TOOL_DEFINITIONS = [
  {
    name: "db_list_tables",
    description:
      "List PostgreSQL tables in RivalHub with approximate row counts and disk sizes. Supports optional keyword filtering.",
    inputSchema: {
      type: "object",
      properties: {
        schema: {
          type: "string",
          description: "PostgreSQL schema name (default: public).",
        },
        filter: {
          type: "string",
          description: "Optional case-insensitive substring to filter table names.",
        },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "db_describe_table",
    description:
      "Inspect columns, primary keys, foreign keys, indexes, and triggers for a specific RivalHub PostgreSQL table.",
    inputSchema: {
      type: "object",
      required: ["table"],
      properties: {
        table: {
          type: "string",
          description: "Exact table name (e.g. matches, users, seasons, stored_assets).",
        },
        schema: {
          type: "string",
          description: "PostgreSQL schema name (default: public).",
        },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "db_query",
    description:
      "Run a single read-only SQL query (SELECT / WITH / EXPLAIN / SHOW) against RivalHub PostgreSQL 17 inside a READ ONLY transaction. Returns JSON rows (or plain text for EXPLAIN/SHOW). Avoid selecting raw bytea columns.",
    inputSchema: {
      type: "object",
      required: ["sql"],
      properties: {
        sql: {
          type: "string",
          description: "Single SELECT / WITH / EXPLAIN / SHOW SQL statement.",
        },
        limit: {
          type: "integer",
          description: "Max rows to return when wrapping SELECT queries (default: 100, max: 1000).",
        },
        timeout_ms: {
          type: "integer",
          description: "Statement timeout in milliseconds (default: 15000, max: 60000).",
        },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "db_execute",
    description:
      "Execute full-permission SQL statements (INSERT, UPDATE, DELETE, DDL, maintenance) against RivalHub PostgreSQL 17. Setting dry_run=true wraps execution in BEGIN...ROLLBACK, which only guarantees rollback for transactional DML (not DDL, explicit COMMIT, or non-transactional operations).",
    inputSchema: {
      type: "object",
      required: ["sql"],
      properties: {
        sql: {
          type: "string",
          description: "SQL statement(s) to execute.",
        },
        dry_run: {
          type: "boolean",
          description:
            "If true, wraps execution in BEGIN...ROLLBACK (transactional DML preview only; default: false).",
        },
        as_superuser: {
          type: "boolean",
          description:
            "Run as postgres superuser for DDL or privileged maintenance (default: false).",
        },
        timeout_ms: {
          type: "integer",
          description: "Statement timeout in milliseconds (default: 30000, max: 120000).",
        },
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "app_health",
    description:
      "Check RivalHub application health (/api/health), release version (/api/system/release), and container uptime on the production host.",
    inputSchema: {
      type: "object",
      properties: {},
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "app_scheduler_status",
    description:
      "Inspect all RivalHub in-process scheduled jobs from scheduled_job_health (last started, last succeeded, last manual run, last failure).",
    inputSchema: {
      type: "object",
      properties: {},
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "app_api_request",
    description:
      "Send an HTTP request to RivalHub's local app listener over SSH (supports both host-Caddy and bundled-Caddy deployments).",
    inputSchema: {
      type: "object",
      required: ["path"],
      properties: {
        path: {
          type: "string",
          description: "API path starting with / (e.g. /api/public/v1/seasons).",
        },
        method: {
          type: "string",
          enum: ["GET", "POST", "PUT", "PATCH", "DELETE"],
          description: "HTTP method (default: GET).",
        },
        headers: {
          type: "object",
          description: "Optional key-value HTTP headers.",
          additionalProperties: { type: "string" },
        },
        body: {
          type: "string",
          description: "Optional raw request body (usually JSON string).",
        },
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "app_container_exec",
    description:
      "Execute a shell command inside the running rivalhub application container for full-permission app inspection or maintenance.",
    inputSchema: {
      type: "object",
      required: ["command"],
      properties: {
        command: {
          type: "string",
          description: "Command string passed to sh -lc inside the rivalhub container.",
        },
        timeout_ms: {
          type: "integer",
          description: "Timeout in milliseconds (default: 30000, max: 120000).",
        },
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "ops_status",
    description:
      "Check host memory/swap, disk usage, CPU load, Docker containers, and live container memory/CPU stats.",
    inputSchema: {
      type: "object",
      properties: {},
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "ops_logs",
    description:
      "Read recent logs from rivalhub container, postgres container, or caddy (auto-detects bundled caddy container vs host systemd caddy).",
    inputSchema: {
      type: "object",
      properties: {
        service: {
          type: "string",
          enum: ["rivalhub", "postgres", "caddy"],
          description: "Target service (default: rivalhub).",
        },
        tail: {
          type: "integer",
          description: "Number of log lines to return (default: 100, max: 500).",
        },
        since: {
          type: "string",
          description: "Optional time window (e.g. 15m, 2h, 24h).",
        },
        grep: {
          type: "string",
          description: "Optional case-insensitive substring filter.",
        },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "ops_backup",
    description:
      "Run RivalHub's official encrypted backup script (scripts/ops/backup.sh) in the deploy directory.",
    inputSchema: {
      type: "object",
      properties: {
        output_path: {
          type: "string",
          description: "Optional output path argument forwarded to scripts/ops/backup.sh.",
        },
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "ops_service_action",
    description:
      "Run lifecycle actions on RivalHub services: ps, restart rivalhub, restart postgres, reload caddy (container or host), or compose up -d.",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        action: {
          type: "string",
          enum: [
            "compose_ps",
            "restart_rivalhub",
            "restart_postgres",
            "reload_caddy",
            "compose_up",
          ],
          description: "Lifecycle action to execute.",
        },
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "ops_shell",
    description:
      "Full-permission escape hatch: execute an arbitrary bash command on the RivalHub production host over SSH.",
    inputSchema: {
      type: "object",
      required: ["command"],
      properties: {
        command: {
          type: "string",
          description: "Shell command to execute on the host.",
        },
        timeout_ms: {
          type: "integer",
          description: "Timeout in milliseconds (default: 30000, max: 120000).",
        },
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
];

const READ_ONLY_TOOL_NAMES = new Set(
  TOOL_DEFINITIONS.filter((tool) => tool.annotations?.readOnlyHint === true).map(
    (tool) => tool.name,
  ),
);

export function getToolDefinitions(config) {
  if (config?.readOnly) {
    return TOOL_DEFINITIONS.filter((tool) => READ_ONLY_TOOL_NAMES.has(tool.name));
  }
  return TOOL_DEFINITIONS;
}

export async function handleToolCall(name, args = {}, ssh, config, options = {}) {
  if (config?.readOnly && !READ_ONLY_TOOL_NAMES.has(name)) {
    throw new Error(`Tool '${name}' is disabled in read-only mode (RIVALHUB_READ_ONLY=1)`);
  }

  switch (name) {
    case "db_list_tables": {
      const schema = assertIdentifier(args.schema || "public", "schema");
      const filterClause = args.filter
        ? `AND c.relname ILIKE ${sqlLiteral(`%${String(args.filter)}%`)}`
        : "";
      const sql = `
        SELECT json_agg(row_to_json(t)) FROM (
          SELECT
            c.relname AS table_name,
            COALESCE(s.n_live_tup, 0) AS approx_rows,
            pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
          WHERE n.nspname = ${sqlLiteral(schema)}
            AND c.relkind IN ('r', 'p')
            ${filterClause}
          ORDER BY c.relname
        ) t;
      `;
      const out = (
        await ssh.runPsql(sql, { tuplesOnly: true, timeoutMs: 15_000, signal: options.signal })
      ).trim();
      const rows = out ? JSON.parse(out) : [];
      return JSON.stringify({ schema, count: rows.length, tables: rows }, null, 2);
    }

    case "db_describe_table": {
      const schema = assertIdentifier(args.schema || "public", "schema");
      const table = assertIdentifier(args.table, "table");
      const sql = `
        SELECT json_build_object(
          'schema', ${sqlLiteral(schema)},
          'table', ${sqlLiteral(table)},
          'columns', COALESCE((
            SELECT json_agg(json_build_object(
              'name', column_name,
              'type', udt_name,
              'nullable', is_nullable = 'YES',
              'default', column_default
            ) ORDER BY ordinal_position)
            FROM information_schema.columns
            WHERE table_schema = ${sqlLiteral(schema)} AND table_name = ${sqlLiteral(table)}
          ), '[]'::json),
          'constraints', COALESCE((
            SELECT json_agg(json_build_object(
              'name', conname,
              'type', contype,
              'definition', pg_get_constraintdef(c.oid)
            ) ORDER BY conname)
            FROM pg_constraint c
            JOIN pg_class rel ON rel.oid = c.conrelid
            JOIN pg_namespace n ON n.oid = rel.relnamespace
            WHERE n.nspname = ${sqlLiteral(schema)} AND rel.relname = ${sqlLiteral(table)}
          ), '[]'::json),
          'indexes', COALESCE((
            SELECT json_agg(json_build_object(
              'name', indexname,
              'definition', indexdef
            ) ORDER BY indexname)
            FROM pg_indexes
            WHERE schemaname = ${sqlLiteral(schema)} AND tablename = ${sqlLiteral(table)}
          ), '[]'::json),
          'triggers', COALESCE((
            SELECT json_agg(json_build_object(
              'name', tgname,
              'definition', pg_get_triggerdef(t.oid)
            ) ORDER BY tgname)
            FROM pg_trigger t
            JOIN pg_class rel ON rel.oid = t.tgrelid
            JOIN pg_namespace n ON n.oid = rel.relnamespace
            WHERE n.nspname = ${sqlLiteral(schema)}
              AND rel.relname = ${sqlLiteral(table)}
              AND NOT t.tgisinternal
          ), '[]'::json)
        )::text;
      `;
      const out = (
        await ssh.runPsql(sql, { tuplesOnly: true, timeoutMs: 15_000, signal: options.signal })
      ).trim();
      return JSON.stringify(JSON.parse(out), null, 2);
    }

    case "db_query": {
      if (typeof args.sql !== "string" || !args.sql.trim()) {
        throw new Error("sql is required");
      }
      if (args.as_superuser !== undefined) {
        throw new Error("db_query does not allow as_superuser; use db_execute for privileged SQL");
      }
      const cleaned = assertSafeReadOnlyQuery(args.sql);
      const limit = clampInt(args.limit, 100, 1, 1000);
      const timeoutMs = clampInt(args.timeout_ms, 15_000, 1000, 60_000);
      const isExplainOrShow = /^\s*(EXPLAIN|SHOW)\b/i.test(cleaned);

      if (isExplainOrShow) {
        const script = [
          "BEGIN READ ONLY;",
          `SET LOCAL statement_timeout = ${timeoutMs};`,
          `${cleaned};`,
          "COMMIT;",
        ].join("\n");
        return await ssh.runPsql(script, {
          timeoutMs: timeoutMs + 5000,
          signal: options.signal,
        });
      }

      const wrapped = [
        "BEGIN READ ONLY;",
        `SET LOCAL statement_timeout = ${timeoutMs};`,
        `SELECT COALESCE(json_agg(row_to_json(_q)), '[]'::json)::text FROM (SELECT * FROM (${cleaned}) AS _inner LIMIT ${limit}) AS _q;`,
        "COMMIT;",
      ].join("\n");

      const { stdout, stdoutTruncated } = await ssh.runPsql(wrapped, {
        tuplesOnly: true,
        timeoutMs: timeoutMs + 5000,
        signal: options.signal,
        returnMeta: true,
      });
      if (stdoutTruncated) {
        throw new Error(
          "Query result exceeded the 512 KiB output limit. Add a tighter LIMIT or exclude large columns (e.g. bytea/jsonb).",
        );
      }
      const jsonLine = stdout
        .split("\n")
        .map((line) => line.trim())
        .find((line) => line.startsWith("[") || line.startsWith("{"));
      const rows = jsonLine ? JSON.parse(jsonLine) : [];
      return JSON.stringify(
        {
          row_count: Array.isArray(rows) ? rows.length : 1,
          limit_applied: limit,
          rows,
        },
        null,
        2,
      );
    }

    case "db_execute": {
      if (typeof args.sql !== "string" || !args.sql.trim()) {
        throw new Error("sql is required");
      }
      const timeoutMs = clampInt(args.timeout_ms, 30_000, 1000, 120_000);
      const dryRun = parseStrictBoolean(args.dry_run, "dry_run", false);
      const asSuperuser = parseStrictBoolean(args.as_superuser, "as_superuser", false);

      const script = dryRun
        ? [
            "BEGIN;",
            `SET LOCAL statement_timeout = ${timeoutMs};`,
            args.sql.trim(),
            "ROLLBACK;",
          ].join("\n")
        : [`SET statement_timeout = ${timeoutMs};`, args.sql.trim()].join("\n");

      const out = await ssh.runPsql(script, {
        asSuperuser,
        timeoutMs: timeoutMs + 5000,
        signal: options.signal,
      });
      return JSON.stringify(
        {
          dry_run: dryRun,
          as_superuser: asSuperuser,
          output: out.trim(),
        },
        null,
        2,
      );
    }

    case "app_health": {
      const [healthOut, releaseOut, psRes] = await Promise.all([
        executeAppRequest(ssh, config, { method: "GET", path: "/api/health" }, options).catch(
          (err) => `ERROR: ${err instanceof Error ? err.message : String(err)}`,
        ),
        executeAppRequest(
          ssh,
          config,
          { method: "GET", path: "/api/system/release" },
          options,
        ).catch((err) => `ERROR: ${err instanceof Error ? err.message : String(err)}`),
        ssh.runOrThrow(
          `docker ps --filter ${shellQuote(`label=com.docker.compose.project=${config.composeProject}`)} --format 'table {{.Names}}\\t{{.Status}}\\t{{.Image}}'`,
          { timeoutMs: 20_000, signal: options.signal },
        ),
      ]);
      return [
        "=== /api/health ===",
        healthOut,
        "",
        "=== /api/system/release ===",
        releaseOut,
        "",
        "=== containers ===",
        psRes.stdout.trim(),
      ].join("\n");
    }

    case "app_scheduler_status": {
      const sql = `
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT * FROM scheduled_job_health ORDER BY job_key
        ) t;
      `;
      const out = (
        await ssh.runPsql(sql, { tuplesOnly: true, timeoutMs: 15_000, signal: options.signal })
      ).trim();
      const jobs = out ? JSON.parse(out) : [];
      return JSON.stringify({ job_count: jobs.length, jobs }, null, 2);
    }

    case "app_api_request": {
      const path = typeof args.path === "string" ? args.path.trim() : "";
      if (!path.startsWith("/")) {
        throw new Error("path must start with '/'");
      }
      const method = String(args.method || "GET").toUpperCase();
      if (!ALLOWED_HTTP_METHODS.has(method)) {
        throw new Error(`Unsupported HTTP method: ${method}`);
      }
      const headers = {};
      if (args.headers !== undefined) {
        if (!args.headers || typeof args.headers !== "object" || Array.isArray(args.headers)) {
          throw new Error("headers must be a key-value object");
        }
        for (const [k, v] of Object.entries(args.headers)) {
          headers[k] = String(v);
        }
      }
      const body = typeof args.body === "string" ? args.body : "";
      return await executeAppRequest(ssh, config, { method, path, headers, body }, options);
    }

    case "app_container_exec": {
      if (typeof args.command !== "string" || !args.command.trim()) {
        throw new Error("command is required");
      }
      const timeoutMs = clampInt(args.timeout_ms, 30_000, 1000, 120_000);
      const container = await ssh.findServiceContainer("rivalhub", false, options);
      const cmd = `docker exec ${shellQuote(container)} sh -lc ${shellQuote(args.command)}`;
      const result = await ssh.run(cmd, { timeoutMs, signal: options.signal });
      return {
        text: JSON.stringify(
          {
            container,
            exit_code: result.code,
            stdout: result.stdout.trim(),
            stderr: result.stderr.trim(),
          },
          null,
          2,
        ),
        isError: result.code !== 0,
      };
    }

    case "ops_status": {
      const projectFilter = shellQuote(`label=com.docker.compose.project=${config.composeProject}`);
      const cmd = [
        "printf '=== uptime ===\\n'; uptime",
        "printf '\\n=== memory ===\\n'; free -h",
        "printf '\\n=== disk ===\\n'; df -h /",
        `printf '\\n=== docker ps ===\\n'; docker ps --filter ${projectFilter} --format 'table {{.Names}}\\t{{.Status}}\\t{{.Ports}}'`,
        `printf '\\n=== docker stats ===\\n'; ids=$(docker ps -q --filter ${projectFilter}); if [ -n "$ids" ]; then docker stats --no-stream --format 'table {{.Name}}\\t{{.CPUPerc}}\\t{{.MemUsage}}\\t{{.MemPerc}}' $ids; else echo "(no running containers)"; fi`,
      ].join("; ");
      const { stdout } = await ssh.runOrThrow(cmd, { timeoutMs: 25_000, signal: options.signal });
      return stdout.trim();
    }

    case "ops_logs": {
      const service = args.service || "rivalhub";
      if (!ALLOWED_LOG_SERVICES.has(service)) {
        throw new Error(`Unsupported log service: ${String(service)}`);
      }
      const tail = clampInt(args.tail, 100, 1, 500);
      const since = typeof args.since === "string" ? args.since.trim() : "";
      const grep = typeof args.grep === "string" ? args.grep.trim() : "";

      let baseCmd;
      if (service === "caddy") {
        const caddyMode = await resolveCaddyMode(ssh, config, options);
        if (caddyMode === "container") {
          const container = await ssh.findServiceContainer("caddy", false, options);
          const sincePart = since ? ` --since ${shellQuote(since)}` : "";
          baseCmd = `docker logs --tail ${tail}${sincePart} ${shellQuote(container)} 2>&1`;
        } else {
          const sincePart = since ? ` --since ${shellQuote(`-${since}`)}` : "";
          baseCmd = `journalctl -u caddy -n ${tail} --no-pager${sincePart}`;
        }
      } else {
        const container = await ssh.findServiceContainer(service, false, options);
        const sincePart = since ? ` --since ${shellQuote(since)}` : "";
        baseCmd = `docker logs --tail ${tail}${sincePart} ${shellQuote(container)} 2>&1`;
      }

      const { stdout } = await ssh.runOrThrow(baseCmd, {
        timeoutMs: 25_000,
        signal: options.signal,
      });
      if (grep) {
        const needle = grep.toLowerCase();
        const matched = stdout
          .split("\n")
          .filter((line) => line.toLowerCase().includes(needle))
          .join("\n")
          .trim();
        return matched || "(no matching log lines)";
      }
      return stdout.trim() || "(no log lines)";
    }

    case "ops_backup": {
      const deployDir = await ssh.getDeployDir(false, options);
      const outputPath = typeof args.output_path === "string" ? args.output_path.trim() : "";
      const extraArg = outputPath ? ` ${shellQuote(outputPath)}` : "";
      const cmd = `cd ${shellQuote(deployDir)} && bash scripts/ops/backup.sh${extraArg}`;
      const { stdout, stderr } = await ssh.runOrThrow(cmd, {
        timeoutMs: 120_000,
        signal: options.signal,
      });
      return [stdout.trim(), stderr.trim()].filter(Boolean).join("\n") || "Backup completed.";
    }

    case "ops_service_action": {
      const action = args.action;
      if (action === "reload_caddy") {
        const caddyMode = await resolveCaddyMode(ssh, config, options);
        if (caddyMode === "container") {
          const container = await ssh.findServiceContainer("caddy", false, options);
          const { stdout } = await ssh.runOrThrow(
            `docker exec ${shellQuote(container)} caddy reload --config /etc/caddy/Caddyfile`,
            { timeoutMs: 20_000, signal: options.signal },
          );
          return `Caddy container reloaded (${container})${stdout.trim() ? `:\n${stdout.trim()}` : ""}`;
        }
        const { stdout } = await ssh.runOrThrow(
          "systemctl reload caddy && systemctl is-active caddy",
          {
            timeoutMs: 20_000,
            signal: options.signal,
          },
        );
        return `Host Caddy reloaded: ${stdout.trim()}`;
      }

      const deployDir = await ssh.getDeployDir(false, options);
      const actionMap = {
        compose_ps: "docker compose ps",
        restart_rivalhub: "docker compose restart rivalhub && docker compose ps rivalhub",
        restart_postgres: "docker compose restart postgres && docker compose ps postgres",
        compose_up: "docker compose up -d && docker compose ps",
      };
      const subCmd = actionMap[action];
      if (!subCmd) {
        throw new Error(`Unsupported action: ${String(action)}`);
      }
      const { stdout, stderr } = await ssh.runOrThrow(`cd ${shellQuote(deployDir)} && ${subCmd}`, {
        timeoutMs: 60_000,
        signal: options.signal,
      });
      return [stdout.trim(), stderr.trim()].filter(Boolean).join("\n");
    }

    case "ops_shell": {
      if (typeof args.command !== "string" || !args.command.trim()) {
        throw new Error("command is required");
      }
      const timeoutMs = clampInt(args.timeout_ms, 30_000, 1000, 120_000);
      const result = await ssh.run(args.command, { timeoutMs, signal: options.signal });
      return {
        text: JSON.stringify(
          {
            exit_code: result.code,
            stdout: result.stdout.trim(),
            stderr: result.stderr.trim(),
          },
          null,
          2,
        ),
        isError: result.code !== 0,
      };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
