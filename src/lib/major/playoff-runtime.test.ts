import { describe, expect, it, vi } from "vitest";
import { finalizeMajorPlayoffRoundInTransaction } from "./playoff-runtime";
import type { TxDb } from "@/db/client";
vi.mock("@/lib/postevent/guard", () => ({ assertSeasonAllowsTournamentMutationInTx: vi.fn() }));
vi.mock("@/lib/audit/write", () => ({ writeAuditInTx: vi.fn() }));
vi.mock("@/lib/major/run-entrants", () => ({
  loadMajorStageEntrantsInTx: vi.fn(async () =>
    Array.from({ length: 8 }, (_, i) => ({ competitionEntryId: `t${i + 1}`, stageSeed: i + 1 })),
  ),
  loadMajorTournamentEntrantsInTx: vi.fn(),
}));
vi.mock("@/lib/major/run-snapshot", () => ({
  parseMajorRunSnapshot: () => ({
    stage: {
      key: "playoff",
      type: "single_elim",
      teamCount: 8,
      matchFormat: "bo3",
      finalFormat: "bo5",
    },
    hasThirdPlaceMatch: true,
  }),
  materializeMajorStagePlan: vi.fn(),
  makeMajorRunSnapshotV4: vi.fn(),
}));
const row = (
  managedKey: string,
  entryRound: string,
  entryAId: string,
  entryBId: string,
  format = "bo3",
) => ({
  id: managedKey,
  managedKey,
  entryRound,
  entryAId,
  entryBId,
  seasonId: "season",
  stage: "playoff",
  format,
  status: "finished",
  completedAt: new Date(),
  scoreA: format === "bo5" ? 3 : 2,
  scoreB: 0,
});
const qfs = [
  row("qf-1", "quarterfinal", "t1", "t8"),
  row("qf-2", "quarterfinal", "t4", "t5"),
  row("qf-3", "quarterfinal", "t2", "t7"),
  row("qf-4", "quarterfinal", "t3", "t6"),
];
const sfs = [row("sf-1", "semifinal", "t1", "t4"), row("sf-2", "semifinal", "t2", "t3")];
function transaction(managed: object[]) {
  const inserted: Array<Record<string, unknown>> = [];
  const results = [[{ id: "run", stageKey: "playoff", ruleSnapshot: {} }], managed, []];
  const tx = {
    select: () => ({ from: () => ({ where: () => ({ for: async () => results.shift() }) }) }),
    insert: () => ({
      values: (values: Array<Record<string, unknown>>) => ({
        returning: async () => {
          inserted.push(...values);
          return values.map((_, i) => ({ id: String(i) }));
        },
      }),
    }),
  };
  return { tx: tx as unknown as TxDb, inserted };
}
const input = {
  seasonId: "season",
  stageRunId: "run",
  expectedRound: "semifinal" as const,
  actorId: "admin",
};
describe("semifinal finalization", () => {
  it.each([
    [[]],
    [[row("final-1", "final", "t1", "t2", "bo5")]],
    [[row("third-1", "third_place", "t4", "t3")]],
  ])("creates only missing terminal slots", async (...args) => {
    const existing = args[0] as object[];
    const { tx, inserted } = transaction([...qfs, ...sfs, ...existing]);
    const result = await finalizeMajorPlayoffRoundInTransaction(tx, input);
    expect(result.alreadyFinalized).toBe(false);
    expect(result.createdNextRound).toBe(2 - existing.length);
    expect(inserted.map((slot) => slot.managedKey)).toEqual(
      ["final-1", "third-1"].filter(
        (key) => !existing.some((entry) => (entry as { managedKey: string }).managedKey === key),
      ),
    );
  });
  it.each([[[]], [[sfs[0]]]])("fills missing semifinal slots", async (existing) => {
    const { tx, inserted } = transaction([...qfs, ...existing]);
    const result = await finalizeMajorPlayoffRoundInTransaction(tx, {
      ...input,
      expectedRound: "quarterfinal",
    });
    expect(result.createdNextRound).toBe(2 - existing.length);
    expect(inserted.map((slot) => slot.managedKey)).toEqual(
      ["sf-1", "sf-2"].slice(existing.length),
    );
  });
  it("rejects final confirmation while the third-place match is unfinished", async () => {
    const final = row("final-1", "final", "t1", "t2", "bo5");
    const third = {
      ...row("third-1", "third_place", "t4", "t3"),
      status: "scheduled",
      completedAt: null,
      scoreA: null,
      scoreB: null,
    };
    const { tx } = transaction([...qfs, ...sfs, final, third]);
    await expect(
      finalizeMajorPlayoffRoundInTransaction(tx, { ...input, expectedRound: "final" }),
    ).rejects.toThrow();
  });
  it("validates existing facts before treating a retry as complete", async () => {
    const final = row("final-1", "final", "t1", "t2", "bo5");
    const third = row("third-1", "third_place", "t4", "t3");
    const complete = transaction([...qfs, ...sfs, final, third]);
    expect(
      (await finalizeMajorPlayoffRoundInTransaction(complete.tx, input)).alreadyFinalized,
    ).toBe(true);
    const invalid = transaction([...qfs, ...sfs, final, { ...third, format: "bo5" }]);
    await expect(finalizeMajorPlayoffRoundInTransaction(invalid.tx, input)).rejects.toThrow();
  });
});
