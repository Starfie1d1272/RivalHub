import { describe, expect, it, vi } from "vitest";
import { Status } from "brackets-model";
vi.mock("@/db/client", () => ({ db: {} }));
import { projectMajorPlayoffBracket } from "./playoff-stage-read-model";

function makeEntrants() {
  return Array.from({ length: 8 }, (_, index) => ({
    entryId: `team-${index + 1}`,
    teamName: `Team ${index + 1}`,
    seed: index + 1,
    logoUrl: index % 2 === 0 ? `/logos/team-${index + 1}.png` : null,
  }));
}

function makeMatch(overrides: {
  id: string;
  managedKey: string;
  entryAId: string;
  entryBId: string;
  status: "scheduled" | "in_progress" | "finished";
  scoreA: number | null;
  scoreB: number | null;
}) {
  return {
    id: overrides.id,
    seasonId: "season-1",
    stage: "playoff",
    majorStageRunId: "run-1",
    ownership: "major_stage",
    managedKey: overrides.managedKey,
    bracketNodeId: null,
    entryAId: overrides.entryAId,
    entryBId: overrides.entryBId,
    format: overrides.managedKey === "final-1" ? "bo5" : "bo3",
    status: overrides.status,
    scoreA: overrides.scoreA,
    scoreB: overrides.scoreB,
    displayScore: { scoreA: overrides.scoreA, scoreB: overrides.scoreB, source: "series" as const },
    scheduledAt: null,
    completedAt: null,
    isForfeit: false,
  } as unknown as Parameters<typeof projectMajorPlayoffBracket>[0]["matches"][number];
}

describe("projectMajorPlayoffBracket", () => {
  it("projects completed QFs, scheduled SFs, and unresolved Final + native consolation final", () => {
    const entrants = makeEntrants();
    const matches = [
      makeMatch({
        id: "m-qf1",
        managedKey: "qf-1",
        entryAId: "team-1",
        entryBId: "team-8",
        status: "finished",
        scoreA: 2,
        scoreB: 1,
      }),
      makeMatch({
        id: "m-qf2",
        managedKey: "qf-2",
        entryAId: "team-4",
        entryBId: "team-5",
        status: "finished",
        scoreA: 2,
        scoreB: 0,
      }),
      makeMatch({
        id: "m-qf3",
        managedKey: "qf-3",
        entryAId: "team-2",
        entryBId: "team-7",
        status: "finished",
        scoreA: 0,
        scoreB: 2,
      }),
      makeMatch({
        id: "m-qf4",
        managedKey: "qf-4",
        entryAId: "team-3",
        entryBId: "team-6",
        status: "finished",
        scoreA: 2,
        scoreB: 1,
      }),
      makeMatch({
        id: "m-sf1",
        managedKey: "sf-1",
        entryAId: "team-1",
        entryBId: "team-4",
        status: "scheduled",
        scoreA: null,
        scoreB: null,
      }),
      makeMatch({
        id: "m-sf2",
        managedKey: "sf-2",
        entryAId: "team-7",
        entryBId: "team-3",
        status: "scheduled",
        scoreA: null,
        scoreB: null,
      }),
    ];

    const result = projectMajorPlayoffBracket({
      stageName: "Playoffs",
      entrants,
      matches,
      hasThirdPlaceMatch: true,
    });

    expect(result.data.stage).toHaveLength(1);
    expect(result.data.stage[0]).toMatchObject({
      type: "single_elimination",
      settings: { size: 8, consolationFinal: true },
    });
    expect(result.data.group.map((g) => g.number)).toEqual([1, 2]);
    expect(result.data.match).toHaveLength(8);

    expect([...result.matchNodeMap.entries()]).toEqual([
      ["1", "m-qf1"],
      ["2", "m-qf2"],
      ["3", "m-qf3"],
      ["4", "m-qf4"],
      ["5", "m-sf1"],
      ["6", "m-sf2"],
    ]);
    expect(result.matchNodeMap.has("7")).toBe(false);
    expect(result.matchNodeMap.has("8")).toBe(false);

    const qf1 = result.data.match.find((m) => m.id === 1)!;
    expect(qf1.status).toBe(Status.Completed);
    expect(qf1.child_count).toBe(0);
    expect(qf1.opponent1).toEqual({ id: 1, score: 2, result: "win" });
    expect(qf1.opponent2).toEqual({ id: 8, score: 1, result: "loss" });

    const finalMatch = result.data.match.find((m) => m.id === 7)!;
    expect(finalMatch.opponent1).toEqual({ id: null });
    expect(finalMatch.opponent2).toEqual({ id: null });
    expect(finalMatch.status).toBe(Status.Locked);

    const thirdPlace = result.data.match.find((m) => m.id === 8)!;
    expect(thirdPlace.group_id).toBe(2);
    expect(thirdPlace.opponent1).toEqual({ id: null });
    expect(thirdPlace.opponent2).toEqual({ id: null });

    expect(result.participantImages).toEqual([
      { participantId: 1, imageUrl: "/logos/team-1.png" },
      { participantId: 3, imageUrl: "/logos/team-3.png" },
      { participantId: 5, imageUrl: "/logos/team-5.png" },
      { participantId: 7, imageUrl: "/logos/team-7.png" },
    ]);
  });

  it("omits consolation final group and match when hasThirdPlaceMatch is false", () => {
    const result = projectMajorPlayoffBracket({
      entrants: makeEntrants(),
      matches: [],
      hasThirdPlaceMatch: false,
    });

    expect(result.data.stage[0]?.settings).toMatchObject({ consolationFinal: false });
    expect(result.data.group.map((g) => g.number)).toEqual([1]);
    expect(result.data.match).toHaveLength(7);
    expect(result.matchNodeMap.size).toBe(0);
  });

  it("respects null displayScore instead of falling back to raw match scores", () => {
    const entrants = makeEntrants();
    const matchWithSuppressedDisplayScore = {
      ...makeMatch({
        id: "m-qf1",
        managedKey: "qf-1",
        entryAId: "team-1",
        entryBId: "team-8",
        status: "finished",
        scoreA: 2,
        scoreB: 1,
      }),
      displayScore: { scoreA: null, scoreB: null, kind: "series" as const },
    } as unknown as Parameters<typeof projectMajorPlayoffBracket>[0]["matches"][number];

    const result = projectMajorPlayoffBracket({
      entrants,
      matches: [matchWithSuppressedDisplayScore],
      hasThirdPlaceMatch: false,
    });

    const qf1 = result.data.match.find((m) => m.id === 1)!;
    expect(qf1.opponent1).toEqual({ id: 1 });
    expect(qf1.opponent2).toEqual({ id: 8 });
  });
});
