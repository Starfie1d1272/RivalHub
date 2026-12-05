import { randomUUID, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import * as schema from "@/db/schema";
import { betBalance, stakeBetInTx } from "@/lib/bet/service";
import { failureClass } from "./failure-class";
import { fixture, read } from "../harness/bet-fixture";

// This opt-in experiment uses only the fixture's scratch databases.
it.skipIf(process.env.RIVALHUB_BET_CAPACITY !== "1")(
  "measures independent BET rounds and verifies committed outcomes",
  async () => {
    const accountMode = process.env.RIVALHUB_BET_ACCOUNTS ?? "same";
    if (!["same", "different"].includes(accountMode)) throw new Error("INVALID_ACCOUNT_MODE");
    const allIn = process.env.RIVALHUB_BET_AMOUNT === "all";
    const expectedSha = process.env.RIVALHUB_CAPACITY_SHA;
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    if (!expectedSha || expectedSha !== sha || !/^[a-f0-9]{40}$/.test(expectedSha))
      throw new Error("EXACT_SHA_REQUIRED");
    execFileSync("git", [
      "diff",
      "--quiet",
      "HEAD",
      "--",
      "src",
      "drizzle",
      "tests/integration/db/harness/bet-fixture.ts",
      "tests/integration/db/capacity/bet-capacity.test.ts",
      "tests/integration/db/capacity/failure-class.ts",
    ]);
    const source = [
      "tests/integration/db/capacity/failure-class.ts",
      "src/lib/bet/service.ts",
      "tests/integration/db/harness/bet-fixture.ts",
      "tests/integration/db/capacity/bet-capacity.test.ts",
    ];
    const report: {
      sha: string;
      hashes: Record<string, string>;
      dataset: string;
      accountMode: string;
      limits: object;
      rounds: object[];
      stopped?: string;
      boundary?: object;
      cleanup?: boolean;
    } = {
      sha,
      hashes: Object.fromEntries(
        source.map((path) => [path, createHash("sha256").update(readFileSync(path)).digest("hex")]),
      ),
      accountMode,
      dataset: `fresh scratch database per round: one Major, one match, two joined accounts, seven markets, no stakes; ${allIn ? "all available balance" : "one unit"} per request`,
      limits: {
        poolMax: 6,
        poolAcquireTimeoutMs: 2000,
        statementTimeoutMs: 5000,
        lockTimeoutMs: 2000,
        stopOnAnyFailure: true,
        stopAtSampledPoolQueue: 8,
      },
      rounds: [],
    };
    let stopped = false;
    try {
      for (const concurrency of [1, 2, 4, 8, 16]) {
        for (let round = 1; round <= 3 && !stopped; round++) {
          await fixture(async (f) => {
            const pool = f.db.$client;
            pool.options.connectionTimeoutMillis = 2000;
            const market = (await read(f.db, f.seasonId, f.userId)).markets.find(
              (m) => m.type === "match_winner",
            )!;
            const account = await f.db.query.betAccounts.findFirst({
              where: eq(schema.betAccounts.userId, f.userId),
            });
            const otherAccount = await f.db.query.betAccounts.findFirst({
              where: eq(schema.betAccounts.userId, f.otherId),
            });
            expect(account).toBeDefined();
            expect(otherAccount).toBeDefined();
            expect(await f.db.transaction((tx) => betBalance(tx, otherAccount!.id))).toBe(
              BigInt(1000),
            );
            expect(await f.db.select().from(schema.betStakes)).toHaveLength(0);
            expect(await f.db.transaction((tx) => betBalance(tx, account!.id))).toBe(BigInt(1000));
            let maxQueue = 0;
            const samples = setInterval(() => {
              maxQueue = Math.max(maxQueue, pool.waitingCount);
            }, 5);
            const requests = Array.from({ length: concurrency }, (_, index) => ({
              id: randomUUID(),
              userId: accountMode === "different" && index % 2 ? f.otherId : f.userId,
              totalMs: 0,
              acquireAndBeginMs: null as number | null,
              transactionMs: null as number | null,
              failure: null as string | null,
              effectiveTimeouts: null as { statement: string; lock: string } | null,
            }));
            const started = performance.now();
            try {
              await Promise.all(
                requests.map(async (request) => {
                  const at = performance.now();
                  let began: number | undefined;
                  try {
                    await f.db.transaction(async (tx) => {
                      began = performance.now();
                      request.acquireAndBeginMs = began - at;
                      const settings = await tx.execute(
                        sql`select set_config('statement_timeout','5s',true) as statement, set_config('lock_timeout','2s',true) as lock`,
                      );
                      const row = settings.rows[0] as { statement: string; lock: string };
                      request.effectiveTimeouts = row;
                      if (row.statement !== "5s" || row.lock !== "2s")
                        throw new Error("TIMEOUT_CONFIGURATION_MISMATCH");
                      await stakeBetInTx(tx, {
                        seasonId: f.seasonId,
                        userId: request.userId,
                        marketId: market.id,
                        optionId: market.options[0]!.id,
                        amount: allIn ? "all" : "1",
                        requestId: request.id,
                      });
                    });
                  } catch (error) {
                    request.failure =
                      allIn && error instanceof Error && /可用积分不足/.test(error.message)
                        ? "expected_insufficient"
                        : failureClass(error);
                  } finally {
                    const end = performance.now();
                    request.totalMs = end - at;
                    if (began !== undefined) request.transactionMs = end - began;
                  }
                }),
              );
            } finally {
              clearInterval(samples);
            }
            const elapsedMs = performance.now() - started;
            // Reconcile once, read-only, after all calls have settled. Never resend an unknown write.
            const stored = await f.db
              .select({
                requestId: schema.betStakes.requestId,
                accountId: schema.betStakes.accountId,
                amount: schema.betStakes.amount,
              })
              .from(schema.betStakes);
            const committed = new Set(stored.map((row) => row.requestId));
            const outcomes = requests.map((request) => ({
              totalMs: request.totalMs,
              acquireAndBeginMs: request.acquireAndBeginMs,
              transactionMs: request.transactionMs,
              failure: request.failure,
              effectiveTimeouts: request.effectiveTimeouts,
              observedCommitted: committed.has(request.id),
              outcome: committed.has(request.id)
                ? "committed"
                : request.failure === "expected_insufficient"
                  ? "expected_insufficient"
                  : request.failure
                    ? "unresolved"
                    : "missing",
            }));
            for (const request of requests) {
              const row = stored.find((item) => item.requestId === request.id);
              if (row)
                expect(row.accountId).toBe(
                  request.userId === f.userId ? account!.id : otherAccount!.id,
                );
            }
            expect(stored.length).toBe(committed.size);
            expect(
              outcomes.filter((item) => !item.failure && !item.observedCommitted),
            ).toHaveLength(0);
            const committedForUser = stored.filter((item) => item.accountId === account!.id).length;
            const committedForOther = stored.filter(
              (item) => item.accountId === otherAccount!.id,
            ).length;
            expect(committedForUser + committedForOther).toBe(stored.length);
            expect(await f.db.transaction((tx) => betBalance(tx, account!.id))).toBe(
              BigInt(1000) -
                stored
                  .filter((item) => item.accountId === account!.id)
                  .reduce((sum, item) => sum + item.amount, BigInt(0)),
            );
            expect(await f.db.transaction((tx) => betBalance(tx, otherAccount!.id))).toBe(
              BigInt(1000) -
                stored
                  .filter((item) => item.accountId === otherAccount!.id)
                  .reduce((sum, item) => sum + item.amount, BigInt(0)),
            );
            const failure = outcomes.some(
              (item) => item.failure && item.failure !== "expected_insufficient",
            );
            stopped = failure || maxQueue >= 8;
            if (stopped) report.stopped = failure ? "request_failure" : "sampled_pool_queue";
            report.rounds.push({
              concurrency,
              round,
              elapsedMs,
              maxPoolQueueSampled: maxQueue,
              outcomes,
              committed: stored.length,
              balanceVerified: true,
            });
            if (allIn && !failure) {
              expect(stored).toHaveLength(accountMode === "different" && concurrency > 1 ? 2 : 1);
              expect(
                outcomes.filter((item) => item.outcome === "expected_insufficient"),
              ).toHaveLength(concurrency - stored.length);
              for (const request of requests.filter((item) => committed.has(item.id))) {
                await f.db.transaction((tx) =>
                  stakeBetInTx(tx, {
                    seasonId: f.seasonId,
                    userId: request.userId,
                    marketId: market.id,
                    optionId: market.options[0]!.id,
                    amount: "all",
                    requestId: request.id,
                  }),
                );
              }
              expect(await f.db.select().from(schema.betStakes)).toHaveLength(stored.length);
            }
            // A fresh request establishes post-load recovery; it is not a replay of any failed request.
            if (!failure && !allIn) {
              await f.db.transaction((tx) =>
                stakeBetInTx(tx, {
                  seasonId: f.seasonId,
                  userId: f.userId,
                  marketId: market.id,
                  optionId: market.options[0]!.id,
                  amount: "1",
                  requestId: randomUUID(),
                }),
              );
              expect(await f.db.transaction((tx) => betBalance(tx, account!.id))).toBe(
                BigInt(999) - BigInt(committedForUser),
              );
            }
          });
        }
        if (stopped) break;
      }
      await fixture(async (f) => {
        const market = (await read(f.db, f.seasonId, f.userId)).markets.find(
          (m) => m.type === "match_winner",
        )!;
        const args = {
          seasonId: f.seasonId,
          userId: f.userId,
          marketId: market.id,
          optionId: market.options[0]!.id,
          amount: "1",
          requestId: randomUUID(),
        };
        await f.db.transaction((tx) => stakeBetInTx(tx, args));
        await f.db.transaction((tx) => stakeBetInTx(tx, args));
        expect((await read(f.db, f.seasonId, f.userId)).balance).toBe("999");
        await f.db
          .update(schema.matches)
          .set({ status: "in_progress", gameplayStartedAt: new Date() })
          .where(eq(schema.matches.id, f.matchId));
        await expect(
          f.db.transaction((tx) => stakeBetInTx(tx, { ...args, requestId: randomUUID() })),
        ).rejects.toThrow(/锁定/);
        expect((await read(f.db, f.seasonId, f.userId)).balance).toBe("999");
        report.boundary = {
          replayChargedOnce: true,
          rejectedAfterGameplay: true,
          balanceVerified: true,
        };
      });
      report.cleanup = true;
    } finally {
      if (process.env.RIVALHUB_CAPACITY_REPORT)
        writeFileSync(process.env.RIVALHUB_CAPACITY_REPORT, JSON.stringify(report, null, 2));
    }
    expect(report.stopped).not.toBe("request_failure");
  },
  180_000,
);

it.skipIf(process.env.RIVALHUB_BET_CAPACITY !== "1")(
  "bounds a held pool and a PostgreSQL row lock, then recovers",
  async () => {
    await fixture(async (f) => {
      const pool = f.db.$client;
      pool.options.connectionTimeoutMillis = 100;
      const clients = await Promise.all(Array.from({ length: 6 }, () => pool.connect()));
      try {
        let failure: unknown;
        try {
          const extra = await pool.connect();
          extra.release();
        } catch (error) {
          failure = error;
        }
        expect(failureClass(failure)).toBe("pool_acquisition_timeout");
      } finally {
        for (const client of clients) client.release();
      }
      const holder = await pool.connect();
      const waiter = await pool.connect();
      try {
        await holder.query("BEGIN");
        await holder.query("SELECT id FROM matches WHERE id = $1 FOR UPDATE", [f.matchId]);
        await waiter.query("BEGIN");
        await waiter.query("SET LOCAL lock_timeout = '100ms'");
        let failure: unknown;
        try {
          await waiter.query("SELECT id FROM matches WHERE id = $1 FOR UPDATE", [f.matchId]);
        } catch (error) {
          failure = error;
        }
        expect(failureClass(failure)).toBe("lock_timeout");
      } finally {
        await waiter.query("ROLLBACK");
        await holder.query("ROLLBACK");
        waiter.release();
        holder.release();
      }
      const slow = await pool.connect();
      try {
        await slow.query("BEGIN");
        await slow.query("SET LOCAL statement_timeout = '100ms'");
        let failure: unknown;
        try {
          await slow.query("SELECT pg_sleep(1)");
        } catch (error) {
          failure = error;
        }
        expect(failureClass(failure)).toBe("statement_timeout_or_cancel");
      } finally {
        await slow.query("ROLLBACK");
        slow.release();
      }
      expect((await pool.query("SELECT 1 AS ready")).rows[0]?.ready).toBe(1);
    });
  },
  30000,
);
