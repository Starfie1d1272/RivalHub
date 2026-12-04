import { drizzle } from "drizzle-orm/node-postgres";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { DatabasePool } from "./pool";
import { postgresConnection } from "./postgres-connection";
import * as schema from "./schema";
// Node CLI callers also use this module without the Next server-only facade.
import { captureException, logEvent } from "../lib/observability/logger";
import { assertPreviewDatabaseUrl } from "../lib/runtime/preview";

export type DB = NodePgDatabase<typeof schema>;
export type TxDb = Parameters<Parameters<DB["transaction"]>[0]>[0];

const key = Symbol.for("rivalhub.database-pool");
type PoolSlot = { pool?: DatabasePool; closing?: Promise<void> };
// Node's process object is shared even when Next evaluates a separate realm.
const globals = globalThis as typeof globalThis & { [key]?: PoolSlot };
const nodeProcess = process as NodeJS.Process & { [key]?: PoolSlot };
const slot = (globals[key] ??= nodeProcess[key] ??= {});

function getPool(): DatabasePool {
  if (slot.closing) throw new Error("[db] Database pool is closing.");
  if (slot.pool) return slot.pool;
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("[db] DATABASE_URL 未设置。");
  assertPreviewDatabaseUrl(url);
  const connection = postgresConnection(url);
  const persistent = process.env.NEXT_RUNTIME === "nodejs" && process.env.VERCEL !== "1";
  const pool = new DatabasePool({
    ...connection,
    max: process.env.NODE_ENV === "production" && process.env.VERCEL === "1" ? 3 : 10,
    min: persistent && process.env.NODE_ENV === "production" ? 2 : 0,
    idleTimeoutMillis: persistent ? 30_000 : 5_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on("error", (error: Error) =>
    captureException("db.pool.error", error, {
      scope: "database",
      operation: "pool.error",
      errorClass: "database",
    }),
  );
  slot.pool = pool;
  logEvent({
    level: "info",
    event: "db.pool.created",
    scope: "database",
    operation: "pool.create",
    safeContext: { host: new URL(url).hostname, ssl: connection.ssl !== false },
  });
  return pool;
}

let local: { pool: DatabasePool; db: DB } | undefined;
export const db = new Proxy({} as DB, {
  get(_target, prop) {
    const pool = getPool();
    if (local?.pool !== pool) local = { pool, db: drizzle(pool, { schema }) };
    return Reflect.get(local.db, prop);
  },
});

export function getDatabasePoolSnapshot() {
  const pool = slot.pool;
  if (!pool) return null;
  return {
    total: pool.totalCount,
    idle: pool.idleCount,
    waiting: pool.waitingCount,
    max: pool.options.max ?? null,
    client: pool.getClientSnapshot(),
    acquire: pool.getAcquireSnapshot(),
  };
}

/** Explicit shutdown for Node CLI callers after all their database work finishes. */
export async function closeDatabasePool(): Promise<void> {
  if (slot.closing) return slot.closing;
  if (!slot.pool) return;
  slot.closing = slot.pool.end().finally(() => {
    slot.pool = undefined;
    slot.closing = undefined;
  });
  return slot.closing;
}
