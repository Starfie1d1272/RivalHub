import "server-only";
import { resolveEquipmentSampling } from "@/lib/stats/record-facts";
import type { RivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import type { z } from "zod";
import { mapData, normalizeSteamId64 } from "./schemas";

export interface PublicMapArchiveMeta {
  schemaVersion: string;
  byteSize: number;
  sha256: string;
}

export function mapArchiveDownloadUrl(mapId: string) {
  return `/api/public/v1/maps/${mapId}/data/package`;
}

export function mapDataDto(
  identity: Pick<
    z.input<typeof mapData>,
    | "mapId"
    | "matchId"
    | "seasonId"
    | "seasonSlug"
    | "entryAId"
    | "entryBId"
    | "entryAName"
    | "entryBName"
    | "mapName"
  >,
  evidence: RivalHubDemoEvidenceV1 | null,
  playerIds: ReadonlyMap<string, string>,
  hasOcrRating: boolean,
  hasScoreboard: boolean,
  archive: PublicMapArchiveMeta | null = null,
) {
  const playerId = (steamId: string | null) => (steamId ? (playerIds.get(steamId) ?? null) : null);
  const demoFacts = evidence
    ? {
        participants: evidence.participants.map((row) => ({
          playerId: playerId(row.steamId64),
          steamId64: row.steamId64,
          teamKey: row.observedTeamKey,
        })),
        rounds: evidence.sourceFacts.rounds,
        kills: evidence.sourceFacts.kills.map((row) => ({
          roundSeq: row.roundSeq,
          tick: row.tick,
          weapon: row.weapon,
          headshot: row.headshot,
          killerPlayerId: playerId(row.killerSteamId64),
          killerSteamId64: normalizeSteamId64(row.killerSteamId64),
          victimPlayerId: playerId(row.victimSteamId64),
          victimSteamId64: normalizeSteamId64(row.victimSteamId64),
        })),
        objectives: evidence.sourceFacts.objectives.map((row) => ({
          roundSeq: row.roundSeq,
          tick: row.tick,
          type: row.type,
          site: row.site,
          actorPlayerId: playerId(row.actorSteamId64),
          actorSteamId64: normalizeSteamId64(row.actorSteamId64),
        })),
        playerRounds: evidence.semanticFacts.playerRounds.map((row) => ({
          ...row,
          playerId: playerId(row.steamId64),
          steamId64: normalizeSteamId64(row.steamId64),
        })),
        economyMatrix: evidence.semanticFacts.economyMatrix,
        teamConversions: evidence.semanticFacts.teamConversions,
        playerWeapons: evidence.summaries.playerWeapons.map((row) => ({
          ...row,
          playerId: playerId(row.steamId64),
          steamId64: normalizeSteamId64(row.steamId64),
        })),
      }
    : null;
  return mapData.parse({
    ...identity,
    meta: {
      sourceSchemaVersion: evidence?.source.sourceSchemaVersion ?? null,
      semanticProfile: evidence?.contract.semanticProfile ?? null,
      tickRateHz: evidence?.source.tickRateHz ?? null,
      equipmentSampling: evidence ? resolveEquipmentSampling(evidence.source) : null,
      hasDemo: Boolean(evidence),
      hasArchive: Boolean(archive),
      hasOcrRating,
      coverage: evidence ? "demo" : hasScoreboard ? "scoreboard_only" : "none",
      capabilities: evidence?.quality.capabilities ?? null,
    },
    archive: archive ? { ...archive, downloadUrl: mapArchiveDownloadUrl(identity.mapId) } : null,
    demoFacts,
  });
}
