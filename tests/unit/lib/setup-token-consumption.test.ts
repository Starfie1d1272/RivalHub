import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  db: {
    execute: mocks.execute,
    transaction: mocks.transaction,
  },
}));

import { consumeSetupToken, SETUP_CLAIM_LOCK_KEY } from "@/lib/settings/service";
import { isSetupTokenExpired, verifySetupToken } from "@/lib/setup/session";

interface FakeRow {
  setupClaimedAt: Date | null;
  setupCompletedAt: Date | null;
  setupTokenConsumedAt: Date | null;
}

function fakeDatabase(initial: FakeRow) {
  let row: FakeRow = { ...initial };
  const executed: string[] = [];
  const tx = {
    execute: async (query: unknown) => {
      executed.push(JSON.stringify(query));
      return { rows: [] };
    },
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [row],
        }),
      }),
    }),
    update: () => ({
      set: (values: Partial<FakeRow>) => ({
        where: () => ({
          returning: async () => {
            if (row.setupTokenConsumedAt) return [];
            row = { ...row, ...values };
            return [{ id: 1 }];
          },
        }),
      }),
    }),
  };
  mocks.transaction.mockImplementation(async (run: (tx: unknown) => Promise<unknown>) => run(tx));
  return { executed, read: () => row };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("one-time setup token", () => {
  it("consumes the token exactly once and refuses every later exchange", async () => {
    const database = fakeDatabase({
      setupClaimedAt: null,
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
    });

    expect(await consumeSetupToken()).toBe("consumed");
    expect(database.read().setupTokenConsumedAt).toBeInstanceOf(Date);
    expect(await consumeSetupToken()).toBe("already_consumed");
  });

  it("refuses the exchange once the instance is claimed or initialized", async () => {
    const claimed = fakeDatabase({
      setupClaimedAt: new Date(),
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
    });
    expect(await consumeSetupToken()).toBe("closed");
    expect(claimed.read().setupTokenConsumedAt).toBeNull();

    const completed = fakeDatabase({
      setupClaimedAt: new Date(),
      setupCompletedAt: new Date(),
      setupTokenConsumedAt: null,
    });
    expect(await consumeSetupToken()).toBe("closed");
    expect(completed.read().setupTokenConsumedAt).toBeNull();
  });

  it("serializes the exchange on the same advisory lock as the claim", async () => {
    const database = fakeDatabase({
      setupClaimedAt: null,
      setupCompletedAt: null,
      setupTokenConsumedAt: null,
    });
    await consumeSetupToken();
    expect(database.executed.join(" ")).toContain("pg_advisory_xact_lock");
    expect(SETUP_CLAIM_LOCK_KEY).toBe("rivalhub.setup.claim");
  });

  it("rejects an expired token and accepts an unset or future expiry", () => {
    const now = Date.parse("2026-12-09T00:00:00Z");
    expect(isSetupTokenExpired({ NODE_ENV: "test" as const }, now)).toBe(false);
    expect(
      isSetupTokenExpired(
        { NODE_ENV: "test" as const, RIVALHUB_SETUP_TOKEN_EXPIRES_AT: "not-a-date" },
        now,
      ),
    ).toBe(false);
    expect(
      isSetupTokenExpired(
        { NODE_ENV: "test" as const, RIVALHUB_SETUP_TOKEN_EXPIRES_AT: "2026-12-08T00:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(
      isSetupTokenExpired(
        { NODE_ENV: "test" as const, RIVALHUB_SETUP_TOKEN_EXPIRES_AT: "2026-12-10T00:00:00Z" },
        now,
      ),
    ).toBe(false);
  });

  it("still compares the token itself in constant time", () => {
    const env = { NODE_ENV: "test" as const, RIVALHUB_SETUP_TOKEN: "one-time-token" };
    expect(verifySetupToken("one-time-token", env)).toBe(true);
    expect(verifySetupToken("one-time-tokeN", env)).toBe(false);
    expect(verifySetupToken(null, env)).toBe(false);
  });
});
