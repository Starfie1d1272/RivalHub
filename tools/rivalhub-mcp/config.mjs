import process from "node:process";

function parsePositiveInt(raw, fallback) {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadConfig(env = process.env) {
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
    appBaseUrl: (env.RIVALHUB_APP_URL?.trim() || "http://127.0.0.1:3000").replace(/\/+$/, ""),
  };
}
