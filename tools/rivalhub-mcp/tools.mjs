import { shellQuote } from "./ssh.mjs";

const IDENTIFIER_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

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
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function stripTrailingSemicolons(sql) {
  return String(sql)
    .trim()
    .replace(/;+\s*$/, "");
}

export const TOOL_DEFINITIONS = [
  {
    name: "db_list_tables",
    description:
      "List PostgreSQL tables in RivalHub with approximate row counts and disk sizes. Supports optional keyword filtering across all 133+ tables.",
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
      "Run a read-only SQL query against RivalHub PostgreSQL 17 inside a READ ONLY transaction. Returns JSON rows (or plain text for EXPLAIN/SHOW). Avoid selecting raw bytea columns from stored_assets.",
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
        as_superuser: {
          type: "boolean",
          description: "Run as postgres superuser instead of rivalhub role (default: false).",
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
      "Execute full-permission SQL statements (INSERT, UPDATE, DELETE, DDL, maintenance) against RivalHub PostgreSQL 17. Set dry_run=true to test inside BEGIN...ROLLBACK before committing.",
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
          description: "If true, executes inside a transaction and rolls back at the end.",
        },
        as_superuser: {
          type: "boolean",
          description: "Run as postgres superuser for DDL or privileged maintenance.",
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
      "Send an HTTP request directly to RivalHub's local 127.0.0.1:3000 listener over SSH (e.g. /api/public/v1/seasons, /api/matches/:id/live-viewer, /api/health, /api/system/release).",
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
      destructiveHint: false,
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
      "Check Aliyun host memory/swap, disk usage, CPU load, Docker containers, and live container memory/CPU stats.",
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
      "Read recent logs from rivalhub container, postgres container, or host caddy service.",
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
      "Create a manual PostgreSQL custom-format dump (pg_dump -Fc) on the host before risky mutations, or run RivalHub's scripts/ops/backup.sh.",
    inputSchema: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          enum: ["pg_dump", "full_script"],
          description:
            "pg_dump saves an uncompressed-wrapper custom dump to /tmp; full_script runs scripts/ops/backup.sh in deploy dir (default: pg_dump).",
        },
        output_path: {
          type: "string",
          description: "Optional host file path for pg_dump or local .tar.age output.",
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
      "Run lifecycle actions on RivalHub services: ps, restart rivalhub, restart postgres, reload caddy, or compose up -d.",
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

export async function handleToolCall(name, args = {}, ssh, config) {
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
      const out = (await ssh.runPsql(sql, { tuplesOnly: true, timeoutMs: 15_000 })).trim();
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
      const out = (await ssh.runPsql(sql, { tuplesOnly: true, timeoutMs: 15_000 })).trim();
      return JSON.stringify(JSON.parse(out), null, 2);
    }

    case "db_query": {
      if (typeof args.sql !== "string" || !args.sql.trim()) {
        throw new Error("sql is required");
      }
      const cleaned = stripTrailingSemicolons(args.sql);
      const limit = clampInt(args.limit, 100, 1, 1000);
      const timeoutMs = clampInt(args.timeout_ms, 15_000, 1000, 60_000);
      const asSuperuser = Boolean(args.as_superuser);
      const isExplainOrShow = /^\s*(EXPLAIN|SHOW)\b/i.test(cleaned);

      if (isExplainOrShow) {
        const script = [
          "BEGIN READ ONLY;",
          `SET LOCAL statement_timeout = ${timeoutMs};`,
          `${cleaned};`,
          "COMMIT;",
        ].join("\n");
        return await ssh.runPsql(script, { asSuperuser, timeoutMs: timeoutMs + 5000 });
      }

      const wrapped = [
        "BEGIN READ ONLY;",
        `SET LOCAL statement_timeout = ${timeoutMs};`,
        `SELECT COALESCE(json_agg(row_to_json(_q)), '[]'::json)::text FROM (SELECT * FROM (${cleaned}) AS _inner LIMIT ${limit}) AS _q;`,
        "COMMIT;",
      ].join("\n");

      const out = await ssh.runPsql(wrapped, {
        asSuperuser,
        tuplesOnly: true,
        timeoutMs: timeoutMs + 5000,
      });
      const jsonLine = out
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
      const dryRun = Boolean(args.dry_run);
      const asSuperuser = Boolean(args.as_superuser);

      const script = dryRun
        ? [
            "BEGIN;",
            `SET LOCAL statement_timeout = ${timeoutMs};`,
            args.sql.trim(),
            "ROLLBACK;",
          ].join("\n")
        : [`SET statement_timeout = ${timeoutMs};`, args.sql.trim()].join("\n");

      const out = await ssh.runPsql(script, { asSuperuser, timeoutMs: timeoutMs + 5000 });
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
      const base = config.appBaseUrl;
      const cmd = [
        `printf '=== /api/health ===\\n'`,
        `curl -sS --max-time 5 -w '\\nHTTP_STATUS:%{http_code}\\n' ${shellQuote(`${base}/api/health`)} || true`,
        `printf '\\n=== /api/system/release ===\\n'`,
        `curl -sS --max-time 5 -w '\\nHTTP_STATUS:%{http_code}\\n' ${shellQuote(`${base}/api/system/release`)} || true`,
        `printf '\\n=== containers ===\\n'`,
        `docker ps --filter ${shellQuote(`label=com.docker.compose.project=${config.composeProject}`)} --format 'table {{.Names}}\\t{{.Status}}\\t{{.Image}}'`,
      ].join("; ");
      const { stdout } = await ssh.runOrThrow(cmd, { timeoutMs: 20_000 });
      return stdout.trim();
    }

    case "app_scheduler_status": {
      const sql = `
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT * FROM scheduled_job_health ORDER BY job_key
        ) t;
      `;
      const out = (await ssh.runPsql(sql, { tuplesOnly: true, timeoutMs: 15_000 })).trim();
      const jobs = out ? JSON.parse(out) : [];
      return JSON.stringify({ job_count: jobs.length, jobs }, null, 2);
    }

    case "app_api_request": {
      const path = typeof args.path === "string" ? args.path.trim() : "";
      if (!path.startsWith("/")) {
        throw new Error("path must start with '/'");
      }
      const method = (args.method || "GET").toUpperCase();
      const url = `${config.appBaseUrl}${path}`;
      const curlParts = ["curl", "-sS", "--max-time", "20", "-X", shellQuote(method)];
      if (args.headers && typeof args.headers === "object") {
        for (const [k, v] of Object.entries(args.headers)) {
          curlParts.push("-H", shellQuote(`${k}: ${v}`));
        }
      }
      if (typeof args.body === "string" && args.body.length > 0) {
        curlParts.push("--data-binary", "@-");
      }
      curlParts.push("-w", shellQuote("\nHTTP_STATUS:%{http_code}"), shellQuote(url));
      const { stdout } = await ssh.runOrThrow(curlParts.join(" "), {
        stdin: typeof args.body === "string" ? args.body : "",
        timeoutMs: 25_000,
      });
      return stdout.trim();
    }

    case "app_container_exec": {
      if (typeof args.command !== "string" || !args.command.trim()) {
        throw new Error("command is required");
      }
      const timeoutMs = clampInt(args.timeout_ms, 30_000, 1000, 120_000);
      const container = await ssh.findServiceContainer("rivalhub");
      const cmd = `docker exec ${shellQuote(container)} sh -lc ${shellQuote(args.command)}`;
      const result = await ssh.run(cmd, { timeoutMs });
      return JSON.stringify(
        {
          container,
          exit_code: result.code,
          stdout: result.stdout.trim(),
          stderr: result.stderr.trim(),
        },
        null,
        2,
      );
    }

    case "ops_status": {
      const cmd = [
        "printf '=== uptime ===\\n'; uptime",
        "printf '\\n=== memory ===\\n'; free -h",
        "printf '\\n=== disk ===\\n'; df -h /",
        `printf '\\n=== docker ps ===\\n'; docker ps --filter ${shellQuote(`label=com.docker.compose.project=${config.composeProject}`)} --format 'table {{.Names}}\\t{{.Status}}\\t{{.Ports}}'`,
        `printf '\\n=== docker stats ===\\n'; docker stats --no-stream --format 'table {{.Name}}\\t{{.CPUPerc}}\\t{{.MemUsage}}\\t{{.MemPerc}}' $(docker ps -q --filter ${shellQuote(`label=com.docker.compose.project=${config.composeProject}`)}) 2>/dev/null || true`,
      ].join("; ");
      const { stdout } = await ssh.runOrThrow(cmd, { timeoutMs: 25_000 });
      return stdout.trim();
    }

    case "ops_logs": {
      const service = args.service || "rivalhub";
      const tail = clampInt(args.tail, 100, 1, 500);
      const since = typeof args.since === "string" ? args.since.trim() : "";
      const grep = typeof args.grep === "string" ? args.grep.trim() : "";

      let baseCmd;
      if (service === "caddy") {
        const sincePart = since ? ` --since ${shellQuote(`-${since}`)}` : "";
        baseCmd = `journalctl -u caddy -n ${tail} --no-pager${sincePart}`;
      } else {
        const container = await ssh.findServiceContainer(service);
        const sincePart = since ? ` --since ${shellQuote(since)}` : "";
        baseCmd = `docker logs --tail ${tail}${sincePart} ${shellQuote(container)} 2>&1`;
      }
      if (grep) {
        baseCmd = `${baseCmd} | grep -iF -- ${shellQuote(grep)} || true`;
      }
      const { stdout } = await ssh.runOrThrow(baseCmd, { timeoutMs: 25_000 });
      return stdout.trim() || "(no matching log lines)";
    }

    case "ops_backup": {
      const mode = args.mode || "pg_dump";
      if (mode === "full_script") {
        const deployDir = await ssh.getDeployDir();
        const extraArg = args.output_path ? ` ${shellQuote(args.output_path)}` : "";
        const cmd = `cd ${shellQuote(deployDir)} && bash scripts/ops/backup.sh${extraArg}`;
        const { stdout, stderr } = await ssh.runOrThrow(cmd, { timeoutMs: 120_000 });
        return [stdout.trim(), stderr.trim()].filter(Boolean).join("\n");
      }

      const container = await ssh.findServiceContainer("postgres");
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const targetPath = args.output_path?.trim() || `/tmp/rivalhub-manual-${stamp}.dump`;
      const cmd = [
        `docker exec ${shellQuote(container)} pg_dump --username=${shellQuote(config.dbUser)} --dbname=${shellQuote(config.dbName)} --format=custom > ${shellQuote(targetPath)}`,
        `ls -lh ${shellQuote(targetPath)}`,
      ].join(" && ");
      const { stdout } = await ssh.runOrThrow(cmd, { timeoutMs: 120_000 });
      return `Backup saved:\n${stdout.trim()}`;
    }

    case "ops_service_action": {
      const action = args.action;
      if (action === "reload_caddy") {
        const { stdout } = await ssh.runOrThrow(
          "systemctl reload caddy && systemctl is-active caddy",
          {
            timeoutMs: 20_000,
          },
        );
        return `Caddy reloaded: ${stdout.trim()}`;
      }

      const deployDir = await ssh.getDeployDir();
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
      });
      return [stdout.trim(), stderr.trim()].filter(Boolean).join("\n");
    }

    case "ops_shell": {
      if (typeof args.command !== "string" || !args.command.trim()) {
        throw new Error("command is required");
      }
      const timeoutMs = clampInt(args.timeout_ms, 30_000, 1000, 120_000);
      const result = await ssh.run(args.command, { timeoutMs });
      return JSON.stringify(
        {
          exit_code: result.code,
          stdout: result.stdout.trim(),
          stderr: result.stderr.trim(),
        },
        null,
        2,
      );
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
