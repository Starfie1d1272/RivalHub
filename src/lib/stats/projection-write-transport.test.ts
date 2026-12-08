import { expect, it, vi } from "vitest";
import { STATISTICS_PROJECTION_VERSION } from "./projection-version";
const mocks = vi.hoisted(() => ({ encode: vi.fn(), insert: vi.fn(), collect: vi.fn() }));
vi.mock("./projection-transport", () => ({ encodePerformanceTransport: mocks.encode }));
vi.mock("@cs2-toolkit/stats", () => ({
  collectPerformanceProjection: mocks.collect,
  aggregatePerformanceProjections: vi.fn(() => ({})),
}));
vi.mock("./evidence-adapter", () => ({
  adaptStatsEvidence: () => ({ performance: {}, tournament: {} }),
}));
vi.mock(import("./record-facts"), async (importOriginal) => ({
  ...(await importOriginal()),
  collectRecordFacts: () => ({
    candidates: [],
    equipmentSampling: "unverified",
    economyKnownRounds: 0,
  }),
}));
import { materializeStatisticsProjectionInTx } from "./projection";

it("writes only the current projection version if transport is unavailable", async () => {
  mocks.encode.mockResolvedValue(null);
  const performance = { mapKey: "map", data: { complete: true } };
  mocks.collect.mockReturnValue(performance);
  const rows: Array<{
    projectionVersion: string;
    facts: { performance: unknown; performanceTransport?: unknown };
  }> = [];
  const tx = {
    insert: () => ({
      values: (row: (typeof rows)[number]) => ({
        onConflictDoUpdate: async () => {
          rows.push(row);
        },
      }),
    }),
  };
  const input = {
    tx,
    row: {
      id: "import",
      status: "confirmed",
      evidenceRevision: "revision",
      validatedRevision: null,
    },
    evidence: {
      source: { sourceSchemaVersion: "cs2-demo-format/3.1", exporterVersion: "cs2df/5.0.1" },
      participants: [{ steamId64: "steam" }],
    },
    target: { roster: [{ userId: "user", entryId: "entry" }] },
    resolutions: new Map([["steam", { userId: "user" }]]),
  };
  await materializeStatisticsProjectionInTx(input as never);
  expect(mocks.collect).toHaveBeenCalledTimes(1);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    projectionVersion: STATISTICS_PROJECTION_VERSION,
    facts: { performance },
  });
  expect(rows[0]?.facts).not.toHaveProperty("performanceTransport");
});
