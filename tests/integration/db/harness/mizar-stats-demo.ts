import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { NOW, type seedFixture, type seedMizarStatsHistory } from "./mizar";
import { assertCompetitionMatch } from "@/lib/matches/competition-context";
import { loadEffectiveMatchRoster } from "@/lib/match-rosters/effective";
import { buildEvidenceRevisionForTarget } from "@/lib/demo-integration/revision";
import { CURRENT_DAK_SEMANTIC_PROFILE } from "@/lib/demo-integration/semantic-profile";
import { parseRivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import { adaptStatsEvidence } from "@/lib/stats/evidence-adapter";
import { collectTournamentPerformanceMapProjection } from "@cs2dak/tournament";
import { STATISTICS_PROJECTION_VERSION } from "@/lib/stats/projection-version";
import normalEvidence from "../../../fixtures/demo-evidence/normal-map-v1.json";

/** Local synthetic confirmed projection, built through the same adapter as the
 * existing Demo integration fixtures. It does not read production evidence. */
export async function seedDetailedStats(
  f: Awaited<ReturnType<typeof seedFixture>>,
  history: Awaited<ReturnType<typeof seedMizarStatsHistory>>,
  options: { mapIndex?: number; steamOverrides?: ReadonlyMap<string, string> } = {},
) {
  const match = (await db.query.matches.findFirst({
    where: eq(schema.matches.id, history.matchId),
  }))!;
  assertCompetitionMatch(match);
  const map = (await db.query.matchMaps.findFirst({
    where: eq(schema.matchMaps.id, history.mapIds[options.mapIndex ?? 0]!),
  }))!;
  const roster = await loadEffectiveMatchRoster(db, [history.matchId]);
  const revision = buildEvidenceRevisionForTarget({ match, map, roster });
  const pairingIntentId = randomUUID(),
    pairingId = randomUUID(),
    importId = randomUUID();
  await db.insert(schema.dakPairingIntents).values({
    id: pairingIntentId,
    pollTokenHash: randomUUID(),
    expiresAt: new Date(Date.now() + 600_000),
  });
  await db.insert(schema.dakPairings).values({
    id: pairingId,
    pairingIntentId,
    userId: f.fixtureUserIds[0]!,
    tokenHash: randomUUID(),
    scopes: ["events:read", "evidence:write"],
    seasonIds: [f.seasonId],
  });
  const parsed = parseRivalHubDemoEvidenceV1(normalEvidence);
  const members = {
    teamA: roster.filter((member) => member.entryId === f.entryAId),
    teamB: roster.filter((member) => member.entryId === f.entryBId),
  };
  const offsets = { teamA: 0, teamB: 0 };
  let serialized = JSON.stringify(normalEvidence);
  const observedSteam = (member: (typeof roster)[number]) =>
    options.steamOverrides?.get(member.userId) ?? member.steam64!;
  for (const participant of parsed.participants) {
    const member = members[participant.observedTeamKey][offsets[participant.observedTeamKey]++]!;
    serialized = serialized.replaceAll(participant.steamId64, observedSteam(member));
  }
  const evidence = parseRivalHubDemoEvidenceV1(JSON.parse(serialized));
  evidence.target.entryAId = f.entryAId;
  evidence.target.entryBId = f.entryBId;
  evidence.target.matchId = history.matchId;
  evidence.target.matchMapId = map.id;
  evidence.target.seasonId = f.seasonId;
  evidence.target.expectedMapName = map.mapName;
  evidence.source.mapName = map.mapName;
  await db.insert(schema.matchDemoImports).values({
    id: importId,
    seasonId: f.seasonId,
    matchId: history.matchId,
    matchMapId: map.id,
    stageKey: match.stage,
    demoSha256: "a".repeat(64),
    payloadSha256: "b".repeat(64),
    contractVersion: "rivalhub-demo-evidence/1",
    semanticProfile: CURRENT_DAK_SEMANTIC_PROFILE,
    analysisVersion: "fixture",
    evidenceRevision: revision,
    status: "confirmed",
    payload: evidence,
    submittedByPairingId: pairingId,
    confirmedAt: NOW,
  });
  const bindings = roster.map((member) => ({
    steam64: observedSteam(member),
    userId: member.userId,
    entryId: member.entryId,
  }));
  const adapted = adaptStatsEvidence(
    evidence,
    new Map(bindings.map((binding) => [binding.steam64, binding])),
  );
  await db.insert(schema.matchDemoStatProjections).values({
    importId,
    projectionVersion: STATISTICS_PROJECTION_VERSION,
    payloadSha256: "b".repeat(64),
    demoSha256: "a".repeat(64),
    semanticProfile: CURRENT_DAK_SEMANTIC_PROFILE,
    analysisVersion: "fixture",
    evidenceRevision: revision,
    identityBindings: bindings,
    facts: {
      tournament: adapted.tournament,
      performance: collectTournamentPerformanceMapProjection(adapted.performance),
    },
  });
}
