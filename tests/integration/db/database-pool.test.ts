import { Pool } from "pg";
import { expect, it, vi } from "vitest";
import { DatabasePool } from "@/db/pool";
import { logEvent } from "@/lib/observability/logger";
import { localDatabaseUrl } from "./harness/database";
import { db } from "@/db/client";

vi.mock("@/lib/observability/logger", () => ({ logEvent: vi.fn(), captureException: vi.fn() }));

it("shares one real PG pool across module graphs and keeps a checked-out transaction usable", async () => {
  const a = await import("@/db/client-runtime");
  vi.resetModules();
  const b = await import("@/db/client-runtime");
  const pool = Reflect.get(a.db, "$client") as Pool;
  expect(Reflect.get(b.db, "$client")).toBe(pool);
  const held = await pool.connect();
  try {
    await held.query("BEGIN");
    const idle = await pool.connect();
    const {
      rows: [{ pid }],
    } = await idle.query<{ pid: number }>("select pg_backend_pid() as pid");
    idle.release();
    const removed = new Promise<void>((resolve) => pool.once("remove", resolve));
    expect((await held.query("select pg_terminate_backend($1) as terminated", [pid])).rows).toEqual(
      [{ terminated: true }],
    );
    await removed;
    expect(Reflect.get(b.db, "$client")).toBe(pool);
    expect(pool.listenerCount("error")).toBe(1);
    expect((await pool.query("select 23 as n")).rows).toEqual([{ n: 23 }]);
    expect((await held.query("select 19 as n")).rows).toEqual([{ n: 19 }]);
  } finally {
    await held.query("ROLLBACK");
    held.release();
  }
});

it("preserves the shared pool's real callback return and error channels", async () => {
  const pool = (db as unknown as { $client: Pool }).$client;
  expect(pool.listenerCount("error")).toBe(1);
  const callback = vi.fn();
  await new Promise<void>((resolve, reject) => {
    const returned = pool.query("select $1::int as n", [41], (error, result) => {
      callback();
      if (error) return reject(error);
      try {
        expect(result.rows).toEqual([{ n: 41 }]);
        resolve();
      } catch (failure) {
        reject(failure);
      }
    });
    expect(returned).toBeUndefined();
  });
  await new Promise<void>((resolve, reject) => {
    const returned = pool.query("select 1/0", (error) => {
      callback();
      try {
        expect(error).toMatchObject({ code: "22012" });
        resolve();
      } catch (failure) {
        reject(failure);
      }
    });
    expect(returned).toBeUndefined();
  });
  expect(callback).toHaveBeenCalledTimes(2);
  expect(pool.listenerCount("error")).toBe(1);
});

// Real pg-pool checkout: a timed-out queued write must never run after release.
it("preserves promise/callback checkout, removes timed-out work and keeps the pool usable", async () => {
  const pool = new DatabasePool({
    connectionString: localDatabaseUrl(),
    ssl: false,
    max: 1,
    connectionTimeoutMillis: 1000,
  });
  try {
    const held = await pool.connect();
    try {
      await held.query("create temporary table checkout_probe(value integer)");
      pool.options.connectionTimeoutMillis = 50;
      await expect(pool.query("insert into checkout_probe values (1)")).rejects.toThrow(
        "timeout exceeded when trying to connect",
      );
      expect(pool.waitingCount).toBe(0);
      expect(logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          event: "db.pool.acquire",
          safeContext: {
            poolTotal: 1,
            poolIdle: 0,
            poolWaiting: 0,
            poolMax: 1,
            connectionState: "queued",
            outcome: "failure",
          },
        }),
      );
    } finally {
      held.release();
    }
    const values = await pool.query("select * from checkout_probe");
    expect(values.rows).toEqual([]);
    await new Promise<void>((resolve, reject) =>
      pool.connect((error, client, release) => {
        if (error) {
          reject(error);
          return;
        }
        expect(client).toBeDefined();
        expect(Object.hasOwn(client!, "query")).toBe(false);
        release();
        resolve();
      }),
    );
    expect((await pool.query("select 42 as answer")).rows).toEqual([{ answer: 42 }]);
    expect(pool.totalCount).toBe(1);
    expect(pool.idleCount).toBe(1);
    const acquire = pool.getAcquireSnapshot();
    expect(acquire).toMatchObject({
      count: 5,
      failures: 1,
      states: { connect: 1, queued: 1, reuse: 3 },
    });
    expect(acquire.buckets.reduce((sum, count) => sum + count, 0)).toBe(acquire.count);
    expect(acquire.totalMs).toBeGreaterThanOrEqual(acquire.maxMs);
    expect(acquire.waitingPeak).toBe(1);
    expect(acquire.waitingTotal).toBe(1);
    expect(acquire.waitingSamples).toBe(5);
    expect(acquire.waitingBuckets).toEqual([4, 1, 0, 0, 0]);
    acquire.waitingBuckets.fill(999);
    expect(pool.getAcquireSnapshot().waitingBuckets).toEqual([4, 1, 0, 0, 0]);
    acquire.states.reuse = 999;
    acquire.buckets.fill(999);
    expect(pool.getAcquireSnapshot().states.reuse).toBe(3);
    expect(pool.getAcquireSnapshot().buckets.reduce((sum, count) => sum + count, 0)).toBe(5);
  } finally {
    await pool.end();
  }
});
