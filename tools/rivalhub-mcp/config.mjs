import process from "node:process";

function parsePositiveInt(raw, fallback) {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseBool(raw, fallback = false) {
  if (raw === undefined || raw === null || raw === "") return fallback;
  const normalized = String(raw).trim().toLowerCase();
  if (normalized === "1" || normalized === "true") return true;
  if (normalized === "0" || normalized === "false") return false;
  return fallback;
}

function parseCaddyMode(raw) {
  const normalized = raw?.trim().toLowerCase();
  if (normalized === "container" || normalized === "host") return normalized;
  return "auto";
}

export function loadConfig(env = process.env) {
  const explicitAppUrl = env.RIVALHUB_APP_URL?.trim() || "";
  return {
    sshHost: env.RIVALHUB_SSH_HOST?.trim() || "hub",
    sshPort: env.RIVALHUB_SSH_PORT?.trim() || "",
    sshUser: env.RIVALHUB_SSH_USER?.trim() || "",
    sshBinary: env.RIVALHUB_SSH_BIN?.trim() || "ssh",
    sshTimeoutMs: parsePositiveInt(env.RIVALHUB_SSH_TIMEOUT_MS, 60_000),
    composeProject: env.RIVALHUB_COMPOSE_PROJECT?.trim() || "rivalhub",
    deployDir: env.RIVALHUB_DEPLOY_DIR?.trim() || "",
    dbUser: env.RIVALHUB_DB_USER?.trim() || "rivalhub",
    dbSuperuser: env.RIVALHUB_DB_SUPERUSER?.trim() || "postgres",
    dbName: env.RIVALHUB_DB_NAME?.trim() || "rivalhub",
    appBaseUrl: (explicitAppUrl || "http://127.0.0.1:3000").replace(/\/+$/, ""),
    hasExplicitAppUrl: Boolean(explicitAppUrl),
    caddyMode: parseCaddyMode(env.RIVALHUB_CADDY_MODE),
    readOnly: parseBool(env.RIVALHUB_READ_ONLY, false),
  };
}
