# RivalHub Ops MCP Server

Zero-dependency local stdio [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server for inspecting and operating a self-hosted RivalHub production instance (Docker Compose + PostgreSQL 17 + Caddy) over SSH.

## Requirements

- Node.js 20+ (macOS, Linux, or Windows)
- OpenSSH client (`ssh`) with key-based authentication to the target host

## Configuration

All connection settings are passed via environment variables:

| Variable                   | Default                 | Description                                                                          |
| -------------------------- | ----------------------- | ------------------------------------------------------------------------------------ |
| `RIVALHUB_SSH_HOST`        | `hub`                   | SSH host alias (from `~/.ssh/config`) or IP/hostname                                 |
| `RIVALHUB_SSH_PORT`        | _(empty)_               | Optional SSH port                                                                    |
| `RIVALHUB_SSH_USER`        | _(empty)_               | Optional SSH username                                                                |
| `RIVALHUB_SSH_BIN`         | `ssh`                   | Path to SSH binary                                                                   |
| `RIVALHUB_SSH_TIMEOUT_MS`  | `60000`                 | Default SSH command timeout in ms                                                    |
| `RIVALHUB_COMPOSE_PROJECT` | `rivalhub`              | Docker Compose project name                                                          |
| `RIVALHUB_DEPLOY_DIR`      | _(empty)_               | Optional deploy directory on host                                                    |
| `RIVALHUB_DB_USER`         | `rivalhub`              | PostgreSQL role for routine queries                                                  |
| `RIVALHUB_DB_SUPERUSER`    | `postgres`              | PostgreSQL superuser role when `as_superuser: true`                                  |
| `RIVALHUB_DB_NAME`         | `rivalhub`              | PostgreSQL database name                                                             |
| `RIVALHUB_APP_URL`         | `http://127.0.0.1:3000` | Explicit local app base URL accessed over SSH                                        |
| `RIVALHUB_CADDY_MODE`      | `auto`                  | `auto`, `container` (bundled Caddy), or `host` (systemd)                             |
| `RIVALHUB_READ_ONLY`       | `false`                 | Set `1` or `true` to hide write tools (tool-level guardrail, not a security sandbox) |

## Quick Setup (macOS / Linux / Windows)

Point your MCP client (Gemini Desktop, Claude Desktop, Cursor, etc.) at `tools/rivalhub-mcp/server.mjs` with Node.js and set `RIVALHUB_SSH_HOST` (plus `RIVALHUB_SSH_PORT` / `RIVALHUB_SSH_USER` if not defined in `~/.ssh/config`).

Smoke test:

    printf '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"smoke","version":"1.0.0"}}}\n{"jsonrpc":"2.0","method":"notifications/initialized"}\n{"jsonrpc":"2.0","id":2,"method":"tools/list"}\n' | node tools/rivalhub-mcp/server.mjs
