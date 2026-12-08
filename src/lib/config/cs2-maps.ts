import { getLatestSnapshot, getMapDisplayName } from "@cs2-toolkit/game-data";

const LATEST_GAME_DATA = getLatestSnapshot();

const CS2_MAP_KEYS = [
  "de_mirage",
  "de_inferno",
  "de_nuke",
  "de_ancient",
  "de_dust2",
  "de_anubis",
  "de_train",
  "de_cache",
  "de_overpass",
  "de_vertigo",
] as const;

export type Cs2MapKey = (typeof CS2_MAP_KEYS)[number];

/** Stable CS2 map catalog. Valve rotation never removes historical entries. */
export const CS2_MAP_CATALOG: readonly { readonly key: Cs2MapKey; readonly label: string }[] =
  CS2_MAP_KEYS.map((key) => ({
    key,
    label: getMapDisplayName(LATEST_GAME_DATA, key, "en") ?? key.replace(/^de_/, ""),
  }));

export const SUPPORTED_CS2_MAP_KEYS: readonly Cs2MapKey[] = CS2_MAP_KEYS;

/** Competition BP uses the fixed seven-map sequence. */
export function isCompetitionVetoPool(mapPool: readonly string[]): boolean {
  return (
    mapPool.length === 7 &&
    new Set(mapPool).size === 7 &&
    mapPool.every((mapName) => mapName.trim().length > 0)
  );
}

/** Current Valve/Premier reference pool; mutable rotation is isolated here. */
export const CURRENT_CS2_ACTIVE_DUTY_MAP_POOL = [
  "de_mirage",
  "de_inferno",
  "de_nuke",
  "de_ancient",
  "de_dust2",
  "de_anubis",
  "de_cache",
] as const satisfies readonly Cs2MapKey[];
