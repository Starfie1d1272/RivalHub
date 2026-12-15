import {
  getItem,
  getItemDisplayName,
  getLatestSnapshot,
  type ItemCategory,
} from "@cs2-toolkit/game-data";
import type { Condition, PrismFacts } from "@rivalhub/prism";
import type { RivalHubDemoEvidenceV1 } from "@/lib/demo-evidence/contract";
import type { StatsPlayerBinding } from "./evidence-adapter";

const gameData = getLatestSnapshot();
const firearmCategories = new Set<ItemCategory>([
  "pistol",
  "smg",
  "shotgun",
  "machinegun",
  "rifle",
  "sniper_rifle",
]);
const sniperDisplayNames = new Set(
  Object.values(gameData.items.items)
    .filter((item) => item.category === "sniper_rifle")
    .map((item) => getItemDisplayName(gameData, item.id, undefined, "en"))
    .filter((name): name is string => name !== null),
);

export function isFirearmWeapon(weapon: string) {
  const item = getItem(gameData, weapon);
  return item !== null && firearmCategories.has(item.category);
}

export function isSniperWeapon(weapon: string) {
  return getItem(gameData, weapon)?.category === "sniper_rifle" || sniperDisplayNames.has(weapon);
}

type Kill = RivalHubDemoEvidenceV1["sourceFacts"]["kills"][number];

function groupByRound<T extends { roundSeq: number }>(rows: readonly T[]) {
  const groups = new Map<number, T[]>();
  for (const row of rows) {
    const bucket = groups.get(row.roundSeq);
    if (bucket) bucket.push(row);
    else groups.set(row.roundSeq, [row]);
  }
  return groups;
}

export async function collectPrismFacts(
  evidence: RivalHubDemoEvidenceV1,
  bindings: ReadonlyMap<string, StatsPlayerBinding>,
) {
  // The projection CLI runs under tsx CommonJS, while PRISM exports ESM only.
  const { mergePrismFacts } = await import("@rivalhub/prism");
  const capabilities = evidence.quality.capabilities;
  const { rounds, kills, objectives } = evidence.sourceFacts;
  const playersByRound = groupByRound(evidence.semanticFacts.playerRounds);
  const killsByRound = groupByRound(kills);
  const objectivesByRound = groupByRound(objectives);
  const byPlayer = new Map<string, PrismFacts[]>();
  const teams = new Map(evidence.participants.map((p) => [p.steamId64, p.observedTeamKey]));
  for (const round of rounds) {
    const players = playersByRound.get(round.roundSeq) ?? [];
    const events = (killsByRound.get(round.roundSeq) ?? []).toSorted((a, b) => a.tick - b.tick);
    const plant = Math.min(
      Infinity,
      ...(objectivesByRound.get(round.roundSeq) ?? [])
        .filter((o) => o.type === "planted" && o.tick <= round.endTick)
        .map((o) => o.tick),
    );
    const deaths = new Map<string, number>();
    const first = new Map<string, number>();
    const hostile: Kill[] = [];
    const trades = new Set<Kill>();
    const traded = new Set<Kill>();
    for (const event of events) {
      const { killerSteamId64: killer, victimSteamId64: victim, tick } = event;
      if (tick <= round.endTick && !deaths.has(victim)) deaths.set(victim, tick);
      if (!killer || teams.get(killer) === teams.get(victim)) continue;
      // Box-score exchanges and sniper kills include post-decision events.
      const previous = hostile.findLast(
        (k) => k.killerSteamId64 === victim && tick - k.tick <= 6 * evidence.source.tickRateHz,
      );
      if (previous) {
        trades.add(event);
        traded.add(previous);
      }
      hostile.push(event);
      if (tick > round.endTick) continue;
      if (!first.has(killer)) first.set(killer, tick);
      if (!first.has(victim)) first.set(victim, tick);
    }
    const liveGuns = hostile.filter((k) => k.tick <= round.endTick && isFirearmWeapon(k.weapon));
    for (const p of players) {
      const id = p.steamId64;
      const userId = bindings.get(id)!.userId;
      const peers = players.filter((q) => q.teamKey === p.teamKey && q.steamId64 !== id);
      const death = deaths.get(id) ?? Infinity;
      const contact = first.get(id);
      const gunKills = liveGuns.filter((k) => k.killerSteamId64 === id).length;
      const sniperKills = hostile.filter(
        (k) => k.killerSteamId64 === id && isSniperWeapon(k.weapon),
      ).length;
      const tradedDeaths = hostile.filter((k) => k.victimSteamId64 === id && traded.has(k)).length;
      const t = p.side === "t";
      const teamA = p.teamKey === "teamA";
      const condition: Condition = teamA
        ? `${p.side}/${round.teamAEconomy}/${round.teamBEconomy}`
        : `${p.side}/${round.teamBEconomy}/${round.teamAEconomy}`;
      const won = p.openingDuel === "won";
      const lost = p.openingDuel === "lost";
      const { heDamage, fireDamage, smokesThrown, flashesThrown, enemyBlindSeconds, flashAssists } =
        p.utility;
      const records = byPlayer.get(userId) ?? [];
      records.push({
        maps: 1,
        rounds: 1,
        tRounds: Number(t),
        ...(capabilities.economy === "available" ? { economy: { [condition]: 1 } } : {}),
        kills: p.kills,
        deaths: p.deaths,
        ...(capabilities.damages === "available"
          ? {
              damage: p.damage,
            }
          : {}),
        ...(capabilities.utility === "available"
          ? {
              heDamage,
              fireDamage,
              smokesThrown,
              flashesThrown,
              enemyBlindSeconds,
              flashAssists,
            }
          : {}),
        gunKills,
        gunDeaths: liveGuns.filter((k) => k.victimSteamId64 === id).length,
        gunKillRounds: Number(gunKills > 0),
        gunMultiRounds: Number(gunKills >= 2),
        gunTripleRounds: Number(gunKills >= 3),
        tEarly: Number(
          t &&
            contact !== undefined &&
            peers.filter((q) => (first.get(q.steamId64) ?? Infinity) < contact).length < 2,
        ),
        tFirstKills: Number(t && won),
        tFirstDeaths: Number(t && lost),
        tTradedFirstDeaths: Number(t && lost && tradedDeaths > 0),
        tTradedDeaths: t ? tradedDeaths : 0,
        tradeKills: hostile.filter((k) => k.killerSteamId64 === id && trades.has(k)).length,
        tradedDeaths,
        firstKills: Number(won),
        firstDeaths: Number(lost),
        firstKillWins: Number(won && round.winnerTeamKey === p.teamKey),
        lastAliveRounds: Number(
          peers.length === 4 && peers.every((q) => (deaths.get(q.steamId64) ?? Infinity) < death),
        ),
        ...(capabilities.bombs === "available"
          ? {
              plantRounds: Number(Number.isFinite(plant)),
              aliveAtPlant: Number(death > plant),
            }
          : {}),
        ...(capabilities.clutches === "available"
          ? {
              clutch1: Number(p.clutch?.opponentCount === 1),
              clutch2: Number(p.clutch?.opponentCount === 2),
              clutch3: Number(p.clutch?.opponentCount === 3),
              clutch4: Number(p.clutch?.opponentCount === 4),
              clutch5: Number(p.clutch?.opponentCount === 5),
              clutchWins: Number(!!p.clutch?.won),
            }
          : {}),
        sniperKills,
        sniperFirstKills: Number(
          hostile[0]?.killerSteamId64 === id && isSniperWeapon(hostile[0].weapon),
        ),
        sniperKillRounds: Number(sniperKills > 0),
        sniperMultiRounds: Number(sniperKills >= 2),
      });
      byPlayer.set(userId, records);
    }
  }
  return Object.fromEntries(
    [...byPlayer].map(([id, records]) => [id, { ...mergePrismFacts(records), maps: 1 }]),
  );
}
