import { describe, expect, it, vi } from "vitest";
vi.mock("@/db/client", () => ({ db: {} }));
import { projectPlayoffStage } from "./playoff-stage-read-model";

describe("playoff public projection", () => {
  it("uses frozen seeds for the bracket and leaves future slots as placeholders", () => {
    const entrants = Array.from({ length: 8 }, (_, index) => ({
      entryId: `team-${index + 1}`,
      teamName: `Team ${index + 1}`,
      seed: index + 1,
    }));
    const bracket = projectPlayoffStage({
      entrants,
      matches: [],
      hasThirdPlaceMatch: true,
      matchFormat: "bo3",
      finalFormat: "bo5",
    });
    expect(bracket.rounds.map((round) => round.slots.length)).toEqual([4, 2, 1, 1]);
    expect(
      bracket.rounds[0]!.slots.map(({ teamAName, teamBName }) => [teamAName, teamBName]),
    ).toEqual([
      ["Team 1", "Team 8"],
      ["Team 4", "Team 5"],
      ["Team 2", "Team 7"],
      ["Team 3", "Team 6"],
    ]);
    expect(bracket.rounds[1]!.slots[0]).toMatchObject({
      match: null,
      teamAName: "待定",
      teamBName: "待定",
    });
    expect(bracket.rounds[2]!.slots[0]!.format).toBe("bo5");
  });
});
