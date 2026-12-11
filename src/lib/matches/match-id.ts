/**
 * The public match detail id must be the 8-4-4-4-12 hex form Postgres accepts as
 * `uuid`. Format-only so future UUID versions keep working; the request gate and
 * the loader share this single owner.
 */
export const MATCH_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
