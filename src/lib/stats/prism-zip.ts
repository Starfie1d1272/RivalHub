import { createHash } from "node:crypto";
import { crc32 } from "node:zlib";
import type { ZipFacts } from "@rivalhub/prism";
import { fromBufferPromise } from "yauzl";
import { z } from "zod";
import { researchZipVersion } from "@/lib/demo-evidence/archive-format";
import { isFirearmWeapon, isSniperWeapon } from "./prism-facts";

const count = z.int().nonnegative();
const player = count.max(9);
const side = z.enum(["t", "ct"]);
const event = { roundNumber: count };
const timed = { ...event, tick: count };
const tables = {
  manifest: z.object({
    schemaVersion: researchZipVersion,
    demo: z.object({ hash: z.string() }),
    tickrate: z.int().positive(),
  }),
  players: z
    .array(z.object({ steamId64: z.string(), teamKey: z.enum(["teamA", "teamB"]) }))
    .length(10),
  rounds: z
    .array(
      z.object({
        ...event,
        freezeEndTick: count,
        endTick: count,
        teamASide: side,
        teamBSide: side,
      }),
    )
    .min(1)
    .max(256),
  kills: z.array(z.object({ ...timed, killerIndex: player.nullable(), victimIndex: player })),
  damages: z.array(
    z.object({
      ...timed,
      attackerIndex: player.nullable(),
      victimIndex: player.nullable(),
      weapon: z.string(),
      healthDamage: count,
    }),
  ),
  bombs: z.array(z.object({ ...timed, type: z.string() })),
  "player-economies": z.array(
    z.object({ ...event, playerIndex: player, primaryWeapon: z.string().nullable() }),
  ),
  grenades: z.array(
    z.object({ ...event, throwerIndex: player, grenade: z.string(), grenadeId: z.string() }),
  ),
  blinds: z.array(
    z.object({
      ...event,
      flasherIndex: player.nullable(),
      flashedIndex: player,
      durationSeconds: z.number().nonnegative(),
      flashId: z.string().nullable(),
    }),
  ),
};

export class PrismArchiveError extends Error {
  override name = "PrismArchiveError";
}

export interface PrismArchive {
  bytes: Buffer;
  demoSha256: string;
  archiveSha256: string;
  schemaVersion: string;
}

// Read only scoring tables, never replay or paths from the archive.
async function readTables(bytes: Buffer) {
  const zip = await fromBufferPromise(bytes);
  const files = new Map<string, unknown>();
  try {
    if (zip.entryCount > 128) throw new PrismArchiveError("Too many ZIP entries");
    let remaining = 12 * 1024 * 1024;
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName.replace(/\.json$/, "");
      if (entry.fileName !== name + ".json" || !Object.hasOwn(tables, name)) continue;
      if (
        files.has(name) ||
        entry.uncompressedSize > remaining ||
        entry.uncompressedSize > 4 * 1024 * 1024
      )
        throw new PrismArchiveError("Invalid ZIP table size or duplicate");
      const stream = await zip.openReadStreamPromise(entry);
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        remaining -= chunk.length;
        if (remaining < 0) throw new PrismArchiveError("ZIP limit exceeded");
        chunks.push(chunk);
      }
      const data = Buffer.concat(chunks);
      if (crc32(data) !== entry.crc32) throw new PrismArchiveError("ZIP checksum mismatch");
      const raw: unknown = JSON.parse(data.toString("utf8"));
      if (Array.isArray(raw) && raw.length > 25000)
        throw new PrismArchiveError("Too many ZIP rows");
      files.set(name, raw);
    }
  } finally {
    zip.close();
  }
  function parse<K extends keyof typeof tables>(name: K) {
    return tables[name].parse(files.get(name)) as z.infer<(typeof tables)[K]>;
  }
  return parse;
}

function hasTickInRange(
  ticks: readonly number[] | undefined,
  afterExclusive: number,
  untilInclusive: number,
) {
  if (!ticks || ticks.length === 0 || afterExclusive >= untilInclusive) return false;
  let lo = 0;
  let hi = ticks.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ticks[mid]! <= afterExclusive) lo = mid + 1;
    else hi = mid;
  }
  return lo < ticks.length && ticks[lo]! <= untilInclusive;
}

export async function extractPrismZip(archive: PrismArchive) {
  if (createHash("sha256").update(archive.bytes).digest("hex") !== archive.archiveSha256)
    throw new PrismArchiveError("Archive digest mismatch");
  const read = await readTables(archive.bytes);
  const manifest = read("manifest");
  if (
    manifest.demo.hash.toLowerCase() !== archive.demoSha256 ||
    manifest.schemaVersion !== archive.schemaVersion
  )
    throw new PrismArchiveError("Archive demo mismatch");
  const players = read("players");
  const rounds = read("rounds");
  const roundIds = new Set(rounds.map((r) => r.roundNumber));
  if (
    roundIds.size !== rounds.length ||
    new Set(players.map((p) => p.steamId64)).size !== 10 ||
    players.filter((p) => p.teamKey === "teamA").length !== 5
  )
    throw new PrismArchiveError("Invalid ZIP roster or rounds");
  const team = (index: number) => players[index]!.teamKey;
  const facts: ZipFacts[] = players.map(() => ({
    maps: 1,
    rounds: rounds.length,
    tRounds: 0,
    gunDamage: 0,
    gunDamageTaken: 0,
    tEarlyContacts: 0,
    responses: 0,
    contactSeconds: 0,
    contactRounds: 0,
    lateDamageRounds: 0,
    sniperHeldRounds: 0,
    effectiveFlashes: 0,
    flashesThrown: 0,
  }));
  function group<T extends { roundNumber: number }>(rows: T[]) {
    const groups = new Map<number, T[]>();
    for (const row of rows) {
      if (!roundIds.has(row.roundNumber)) throw new PrismArchiveError("Unknown ZIP round");
      const bucket = groups.get(row.roundNumber) ?? [];
      bucket.push(row);
      groups.set(row.roundNumber, bucket);
    }
    return groups;
  }
  const kills = group(read("kills"));
  const damages = group(read("damages"));
  const bombs = group(read("bombs"));
  const economies = group(read("player-economies"));
  const grenades = group(read("grenades"));
  const blinds = group(read("blinds"));
  for (const round of rounds) {
    const { roundNumber: n, endTick: end, freezeEndTick: start } = round;
    const equipment = economies.get(n) ?? [];
    if (
      round.teamASide === round.teamBSide ||
      start > end ||
      equipment.length !== 10 ||
      new Set(equipment.map((e) => e.playerIndex)).size !== 10
    )
      throw new PrismArchiveError("Incomplete ZIP round");
    for (const e of equipment)
      if (e.primaryWeapon && isSniperWeapon(e.primaryWeapon))
        facts[e.playerIndex]!.sniperHeldRounds++;
    const effective = new Set<string>();
    for (const b of blinds.get(n) ?? []) {
      if (
        b.flasherIndex !== null &&
        b.flashId !== null &&
        team(b.flasherIndex) !== team(b.flashedIndex) &&
        b.durationSeconds >= 1
      )
        effective.add(b.flasherIndex + ":" + b.flashId);
    }
    for (const g of grenades.get(n) ?? []) {
      if (g.grenade !== "flashbang") continue;
      facts[g.throwerIndex]!.flashesThrown++;
      if (effective.delete(g.throwerIndex + ":" + g.grenadeId))
        facts[g.throwerIndex]!.effectiveFlashes++;
    }
    const death = players.map(() => Infinity);
    const first = players.map(() => Infinity);
    const plant = Math.min(
      Infinity,
      ...(bombs.get(n) ?? []).filter((b) => b.type === "planted").map((b) => b.tick),
    );
    const live = (kills.get(n) ?? []).filter((k) => k.tick <= end);
    for (const k of live) death[k.victimIndex] = Math.min(death[k.victimIndex]!, k.tick);
    const hitsByAttacker: number[][] = players.map(() => []);
    const hitsByPair = new Map<number, number[]>();
    for (const { attackerIndex: a, victimIndex: b, tick, weapon, healthDamage } of damages.get(n) ??
      []) {
      if (
        a === null ||
        b === null ||
        team(a) === team(b) ||
        !healthDamage ||
        !isFirearmWeapon(weapon) ||
        tick > end
      )
        continue;
      first[a] = Math.min(first[a]!, tick);
      first[b] = Math.min(first[b]!, tick);
      facts[a]!.gunDamage += healthDamage;
      facts[b]!.gunDamageTaken += healthDamage;
      hitsByAttacker[a]!.push(tick);
      const pairKey = a * 10 + b;
      const pairTicks = hitsByPair.get(pairKey);
      if (pairTicks) pairTicks.push(tick);
      else hitsByPair.set(pairKey, [tick]);
    }
    for (const ticks of hitsByAttacker) ticks.sort((x, y) => x - y);
    for (const ticks of hitsByPair.values()) ticks.sort((x, y) => x - y);
    for (const [i, f] of facts.entries()) {
      const peers = players.flatMap((p, j) => (i !== j && p.teamKey === team(i) ? [j] : []));
      const t = (team(i) === "teamA" ? round.teamASide : round.teamBSide) === "t";
      if (t) f.tRounds++;
      const contact = first[i]!;
      if (contact <= end) {
        f.contactRounds++;
        f.contactSeconds += Math.max(0, contact - start) / manifest.tickrate;
        if (t && peers.filter((j) => first[j]! < contact).length < 2) f.tEarlyContacts++;
      }
      const late = Math.min(plant, peers.map((j) => death[j]!).sort((a, b) => a - b)[2]!);
      if (hasTickInRange(hitsByAttacker[i], late, death[i]!)) f.lateDamageRounds++;
      const responses = new Set<number>();
      for (const { killerIndex: k, victimIndex: v, tick } of live) {
        if (k === null || team(k) === team(i) || !peers.includes(v) || death[i]! <= tick) continue;
        const until = Math.min(tick + 6 * manifest.tickrate, death[i]!, death[k]!);
        if (hasTickInRange(hitsByPair.get(i * 10 + k), tick, until)) responses.add(k);
      }
      f.responses += responses.size;
    }
  }
  return new Map(players.map((p, i) => [p.steamId64, facts[i]!]));
}
