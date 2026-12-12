/** Public statistics aggregates: foreground writers expire their tags; the bound covers scheduler-only writers. */
export const PUBLIC_STATS_CACHE_LIFE = { stale: 30, revalidate: 60, expire: 600 } as const;
