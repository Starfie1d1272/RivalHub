import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseRivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import { collectPrismFacts } from "./prism-facts";
import { playerPrismFacts, playerProfiles, playerScores } from "./player-attributes";

it("keeps decision-time gun output separate from full-round sniper kills across imports", async () => {
  const evidence = parseRivalHubDemoEvidenceV1(
    JSON.parse(readFileSync("tests/fixtures/demo-evidence/normal-map-v1.json", "utf8")),
  );
  const bindings = new Map(
    evidence.participants.map((p, index) => [
      p.steamId64,
      { userId: String(index), entryId: p.observedTeamKey },
    ]),
  );
  const before = await collectPrismFacts(evidence, bindings);
  const first = evidence.sourceFacts.rounds[0]!;
  const shooter = evidence.participants[0]!;
  const victim = evidence.participants.find((p) => p.observedTeamKey !== shooter.observedTeamKey)!;
  evidence.sourceFacts.kills.push({
    roundSeq: first.roundSeq,
    tick: first.endTick + 1,
    killerSteamId64: shooter.steamId64,
    victimSteamId64: victim.steamId64,
    weapon: "awp",
    headshot: false,
  });
  evidence.quality.capabilities.utility = "missing";
  const after = await collectPrismFacts(evidence, bindings);
  expect(after["0"]!.gunKills).toBe(before["0"]!.gunKills);
  expect(after["0"]!.sniperKills).toBe(before["0"]!.sniperKills! + 1);
  const rows = [before, after].map((prism) => ({
    facts: { prism },
    identityBindings: [...bindings.values()],
  }));
  const merged = playerPrismFacts(rows, "0")!;
  expect(merged).toMatchObject({ maps: 2, rounds: 44 });
  expect(playerPrismFacts(rows, "0", victim.observedTeamKey)).toBeNull();
  const { NJU, PRO } = playerProfiles(merged);
  expect(NJU.scores.utility).toBeNull();
  expect(PRO.scores.firepower).toBeNull();
  expect(NJU.scores.sniping).not.toBeNull();
  expect(playerScores(merged)).toContainEqual({
    key: "sniping",
    score: Math.round(NJU.scores.sniping!),
    status: "limited",
  });
});
