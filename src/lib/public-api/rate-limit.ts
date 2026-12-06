import "server-only";

const minuteMs = 60_000;
const key = Symbol.for("rivalhub.public-api-rate-limit");
type Dataset = { body: string; etag: string };
type State = {
  minute: number;
  buckets: Map<string, { total: number; heavy: number }>;
  datasets: Map<string, Promise<Dataset>>;
};
const globals = globalThis as typeof globalThis & { [key]?: State };
const nodeProcess = process as NodeJS.Process & { [key]?: State };
const state =
  (globals[key] ??=
  nodeProcess[key] ??=
    {
      minute: -1,
      buckets: new Map(),
      datasets: new Map(),
    });

export function admitPublicRequest(ip: string | null, heavy: boolean, now = Date.now()) {
  const minute = Math.floor(now / minuteMs);
  const retryAfter = Math.ceil(((minute + 1) * minuteMs - now) / 1_000);
  if (state.minute !== minute) {
    state.minute = minute;
    state.buckets.clear();
  }
  const bucketKey = ip ?? "unknown";
  let bucket = state.buckets.get(bucketKey);
  if (!bucket) {
    if (state.buckets.size >= 4096) return { status: 503, retryAfter } as const;
    bucket = { total: 0, heavy: 0 };
    state.buckets.set(bucketKey, bucket);
  }
  if (bucket.total >= (ip ? 60 : 30) || (heavy && bucket.heavy >= 15))
    return { status: 429, retryAfter } as const;
  bucket.total++;
  if (heavy) bucket.heavy++;
  return null;
}

export function datasetFlight(seasonId: string, load: () => Promise<Dataset>) {
  const existing = state.datasets.get(seasonId);
  if (existing) return existing;
  if (state.datasets.size >= 2) return null;
  const flight = Promise.resolve()
    .then(load)
    .finally(() => state.datasets.delete(seasonId));
  state.datasets.set(seasonId, flight);
  return flight;
}
