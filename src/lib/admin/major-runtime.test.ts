import { describe, expect, it, vi } from "vitest";
import { buildMajorRuntimeData } from "./major-runtime";
vi.mock("@/lib/major/run-snapshot", () => ({ parseMajorRunSnapshot: (value: unknown) => value }));
const snapshot = {
  stage: { key: "playoff", type: "single_elim" },
  stagePlan: [{ key: "playoff" }],
  hasThirdPlaceMatch: true,
};
const run = { id: "run", stageKey: "playoff", finalizedRound: 0, ruleSnapshot: snapshot };
const match = (managedKey: string, status = "finished") => ({
  managedKey,
  status,
  majorStageRunId: "run",
  ownership: "major_stage",
  round: null,
  entryRound: managedKey.startsWith("qf")
    ? "quarterfinal"
    : managedKey.startsWith("sf")
      ? "semifinal"
      : managedKey.startsWith("third")
        ? "third_place"
        : "final",
});
const qfs = [1, 2, 3, 4].map((n) => match(`qf-${n}`));
const runtime = (matches: ReturnType<typeof match>[], finalResultStatus?: string) =>
  buildMajorRuntimeData({ seasonId: "season", stageRuns: [run], matches, finalResultStatus })
    .playoffRuntime!;
describe("Major playoff runtime", () => {
  it("keeps quarterfinal available until both semifinal slots exist", () => {
    expect(runtime(qfs).currentRound).toBe("quarterfinal");
    expect(runtime([...qfs, match("sf-1", "scheduled")]).currentRound).toBe("quarterfinal");
    expect(runtime([...qfs, match("sf-1"), match("sf-2", "scheduled")]).currentRound).toBe(
      "semifinal",
    );
  });
  it("waits for both final slots and counts the third-place match", () => {
    const semifinals = [...qfs, match("sf-1"), match("sf-2")];
    expect(runtime([...semifinals, match("final-1")]).currentRound).toBe("semifinal");
    const finals = [...semifinals, match("final-1"), match("third-1", "scheduled")];
    expect(runtime(finals)).toMatchObject({
      currentRound: "final",
      currentMatchCount: 2,
      completedMatchCount: 1,
    });
    expect(runtime([...semifinals, match("final-1"), match("third-1")])).toMatchObject({
      currentRound: "final",
      currentMatchCount: 2,
      completedMatchCount: 2,
    });
    expect(runtime(finals, "confirmed").currentRound).toBeNull();
  });
});
