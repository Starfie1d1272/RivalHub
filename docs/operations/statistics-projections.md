# Statistics projections and egress

Public statistics read versioned per-map sufficient statistics, never immutable
Evidence. Confirmation and recheck materialize projections in the same transaction
as the import and scoreboard. The single active projection version is owned by
`src/lib/stats/projection-contract.json`; `projection-version.ts` reads the same value for
runtime readers. Writers only materialize `STATISTICS_PROJECTION_VERSION`; rows written by a
superseded version stay untouched and are never served as current, so a missing or older
projection lowers coverage instead of falling back to raw Evidence. Bump the
version when the reducer, adapter or canonical serialized facts change.
This is a domain review obligation, not automatic semantic change detection:
review materialization, adapter, record-fact, `@cs2-toolkit/stats`,
`@cs2-toolkit/game-data` and `@rivalhub/prism` dependency changes
against that contract. SPEC-018 G7 compared all 246 current production projections
in an anonymized local PostgreSQL 17 benchmark and retained performance/1.
Toolkit 1.0.0 keeps the same projection contract, so the dependency upgrade
requires no backfill. See the [G7 evidence](https://github.com/Starfie1d1272/cs2-toolkit/blob/496a7d7b7c9898d08797dc50e06d2c198ac993c6/docs/evidence/stats-g7-2026-12-26.md).
Running backfill with an unchanged version does not rebuild
otherwise current rows, and must not be used to overwrite old-reader semantics.
Box scores use `@cs2-toolkit/stats`. Seven-axis profiles use `@rivalhub/prism`.
Compact record candidates retain all local maxima/ties and round provenance;
map sufficient statistics also support deterministic flash leave-one-map-out.
Equipment candidates require all ten known values and verified freeze-end exporter
semantics. Records/3 recognizes schemas `cs2-demo-format/3.0` and `cs2-demo-format/3.1`
with versioned `cs2df` exporters on majors 3, 4, and 5. Research ZIP acceptance
does not establish equipment sampling eligibility. Unverified sources lower
economy coverage without supplying zero. Record projections also retain every 4K/Ace and classified kill occurrence, per-map event
counts and every player's multi-kill counts. Only exact four/five enemy kills from
Stable/3 playerRounds qualify; TK, suicide and C4/world deaths remain separate.
Utility extrema use single-player, single-round HE plus fire damage. Cumulative
multi-kill leaders sum every map count before selecting ties. Scope aggregates
exclude occurrence arrays in PostgreSQL; event readers reuse current-import,
revision, target and identity checks and select at most 25 occurrences per page
with SQL type/weapon filters. Full events never enter the aggregate remote cache.
The public serializer sends only selected-view summaries and bounded record ties
or event pages. Missing event projections lower coverage rather than imply zero.
Adapter 5 adds `facts.prism` alongside the performance projection and extracts
optional Research ZIP detail counts during materialization, backfill and late
archive uploads (never on public reads). The upload endpoint and PRISM reader
share a closed list of verified Research ZIP versions in `src/lib/demo-evidence/archive-format.ts`.
Extend the archive database constraint before enabling a new writer. Rebuild from confirmed Evidence with
the versioned backfill below before switching readers. Check coverage against
the candidate version and retain the previous rows for rollback. Both reference
pools use the same counts, including maps without a research ZIP; missing or
unusable archives degrade optional details without affecting the seven main
axes. Profile reads use the same current-import, identity-binding and target
checks as performance.

Match map score segments use the current confirmed import and evidence revision
for that match, then read its relational round facts in one bounded batch. They
require a continuous sequence whose cumulative score matches the official map
result; absent or inconsistent rounds do not supply segment scores. The match statistics tag expires the cached result after source changes.

## Rebuild and release

The active Drizzle migration chain creates the server-only projection table.
The scheduled repair job fills missing current-version projections. Operators can
run a targeted backfill and coverage check using the protected production commands
below.

For a local database configured through the canonical local environment:

```bash
pnpm db:stats-projections:backfill
pnpm db:stats-projections:backfill --apply
pnpm db:stats-projections:coverage
```

Backfill defaults to dry-run. Each bounded page is screened in a repeatable-read,
read-only snapshot using batched latest-import metadata, target/roster and current
projection/identity checks. It uses the same canonical roster, revision and identity
owners as single-map validation and never reads raw Evidence for current rows.
Only missing candidates enter individual write transactions. Those transactions
reacquire the existing identity → lineage → season locks and re-read/revalidate
all facts before reading one current artifact and rebuilding it. A screened result
never authorizes a write. Each rebuilt map commits independently; retries skip
already-current projections. `--limit N` bounds missing/rebuilt maps, not unchanged
map scans. Concurrent changes after screening can require another pass. Run an
independent coverage check to establish readiness. Raw source integrity or
canonical validation failure stops the run for investigation. Coverage uses the same batched checks across all
keyset pages in one repeatable-read, read-only snapshot. Defaults are 50 IDs per page,
10,000 scanned maps and a 60-second time budget, with PostgreSQL statement timeouts.
Elapsed-time checks after batch reads and before completion prevent a late batch
from producing a successful ready result. The read-only coverage check reports
reserved platform/season slug conflicts for operators to resolve. A successful
coverage check requires a complete scan with zero missing maps. Operators may explicitly increase
`coverage --scan-limit N --batch-size N --max-duration-ms N` after reviewing the
workload; partial reports from different snapshots cannot be combined into ready.
A currently eligible import must have a valid projection. Superseded, rejected, stale-revision and
non-current-profile imports are not eligible. Superseded projection versions remain
untouched in PostgreSQL and are never read. Confirmation, recheck and backfill write only
the current projection version (`STATISTICS_PROJECTION_VERSION`, currently `adapter/5:records/3`).
The repair job and coverage command track the current version. Before deploying a
projection-version upgrade, run `pnpm db:stats-projections:backfill --apply` and
verify `pnpm db:stats-projections:coverage` reports `ready: true` (`missing: 0`).
A version upgrade that changes the stored `projection_version` is data-incompatible:
declare it through `backwardCompatibleSince` in `scripts/ops/release-compatibility.json`
and recover through the `SPEC-003` maintenance-lock and offline restore path instead of an
image-only rollback.

Use `pnpm db:stats-projections:backfill` and `pnpm db:stats-projections:coverage`
for backfill and read-back. Set `DATABASE_URL` and `RIVALHUB_DB_TARGET=local`
for an isolated loopback database. For protected production runs, set
`RIVALHUB_DB_TARGET=production` and `RIVALHUB_PROTECTED_READ_ONLY_TARGET=production`
for inspection. Apply requires `RIVALHUB_PROTECTED_WRITE_TARGET=production` and
`RIVALHUB_STATS_PROJECTION_WRITE_CONFIRM=I_UNDERSTAND_STATS_PROJECTION_WRITE`.
The registered repair job checks missing current-version projections periodically,
including writes made by the previous application during release cutover. Each invocation
reads one bounded gap window of at most 50 maps whose latest confirmed import has no
current projection, attempts at most 10 rebuilds, and stops starting maps after 20 seconds.
Each SQL statement is capped at five seconds (or the remaining start budget). The window is
ordered by map ID, and every rebuild reacquires the existing identity → lineage → season
locks and revalidates all facts, so concurrent sweeps may select the same window without
rebuilding a map twice. Each sweep advances an in-process keyset cursor past the last map it traversed and
wraps back to the start only after a short window has been processed in full, so an ineligible
or failing prefix cannot starve later maps across sweeps. Ineligible and failed maps stay in
the window and are retried on the next sweep without consuming the rebuild budget of later
maps; deterministically invalid sources are quarantined through the existing recheck owner
and leave the window. Progress is
a repair hint, never a coverage assertion. Reports expose window `candidates`, actually
`scanned`, outcome counters, `durationMs` and `budgetExhausted`; counters are per invocation,
not whole-database totals. Scheduler-only repairs stay stale no longer than each read model's
bounded `cacheLife`. Dependency errors remain retryable failures. This also
prevents repeatedly downloading a permanently invalid artifact.

Never bypass the wrapper or run a visitor-triggered rebuild. Production restriction
recovery and billing quota are separate from code deployment.

## Cache and invalidation

`"use cache"` uses Next.js's process-local handler on the current Linux
production service. Entries and tag invalidation are not shared across instances;
restart clears the cache. See [Compose deployment](../deployment.md). Fresh public event membership is read outside the cache and enters normalized platform/event keys; archived public events remain eligible and withdrawn drafts cannot reuse the previous aggregate. Statistics use the platform statistics tag. Event statistics also have a per-event tag and a tag for cross-event identity or policy changes. Match delivery expires the affected match, event and platform results together. Fresh public-event membership still gates visibility. Authorized draft queries and
viewer membership/invitation state bypass public caches. Mutations expire the tag
immediately: Server Actions use `updateTag`, HTTP entrypoints use
`revalidateTag(tag, { expire: 0 })`. General metadata may retain its existing SWR
policy. Public tournament, match, career and lineup-style results,
platform aggregates, public record-event pages and the official map catalog use bounded `"use cache"`
lifetimes and are actively invalidated by the writes that change them; a missed invalidation
self-heals at the declared `cacheLife` bound.
Fixed-cutoff and rolling lineup comparisons use the committed public population revision.
The match page reads that scalar in the same statement as the match. Scheduled,
unstarted matches share one rolling population. Fixed cutoffs retain the exact
series exclusion. The bounded revision history allows a fixed-cutoff result to
reuse a predecessor when every intervening change began at or after its cutoff.
A cold rebuild checks the revision again within the same read-only
snapshot as Demo, roster, identity and aggregation reads. An in-flight old build
writes only to its own revision key. Source failures leave no valid entry.

The Linux service stores up to 32 disposable population results of up to 2 MiB each,
with a checksum and atomic replacement. Keys include the data revision, cutoff,
series exclusion, calculation and projection versions. Warm lookups retain the
fresh match and access reads. A process restart or unrelated build can reuse
verified results without fetching historical statistics. Relevant official results,
current Demo/roster changes, visibility changes and identity binding changes advance
the revision transactionally. Edits to display names, avatars and scheduling details
leave it unchanged. A future completion timestamp crossing the rolling cutoff may
be reflected when the population next changes or is evicted. Match result, map, lineup, Demo import, confirmed scoreboard and projection changes advance the revision in the same transaction; this includes same-version CLI backfills. Foreground writers expire the affected cache tags after commit, and scheduler-only writes stay stale no longer than each read model's bounded `cacheLife`; see [public cache invalidation](./cache-invalidation.md). Player labels in statistics and record-event pages are read directly from PostgreSQL, so Steam profile refreshes and renames are visible on the next request. The cache does not replace persisted
projections and keys change on deploy; self-hosted process-local entries are lost
on restart and do not share invalidations across instances.

Identity retirement invalidates all dependent maps, not only the import that
introduced an alias. Scoreboard edits, official scores/rosters, event visibility,
Team linkage, identity merge, Demo transitions and official honors invalidate the
shared public results. Failed dependency reads show an unavailable advanced view
while preserving basic profile information; programming/invariant failures are
not converted to valid zero statistics.

## Acceptance and diagnosis

Use equal, representative windows and compare PostgreSQL traffic, not
only query duration or database disk size. Query row counts alone do not measure
bytes. `stats.public.read` spans describe actual cache fills; sampled active spans
record `rivalhub.stats.projection_rows`, `projection_json_bytes` and
`unavailable_maps`. JSON bytes are a diagnostic estimate, not wire-byte billing;
source payloads, identities and SQL parameters must never be logged.

Required scenarios:

- Repeated event/player/long-Team/event-Team reads share results. PRISM scores must not trigger a global population query. Verify cold-cache
  behavior separately after restart.
- Cold caches, new deployments and missing projections never read raw Evidence
  through public statistics. Missing projections produce incomplete coverage.
- DAK directory, admin list and confirmed-match workbench metadata reads omit
  payload. Review/recheck reads only relevant candidate artifacts.
- Confirmation, replacement, rejection, official corrections, identity retirement,
  account merge and withdrawal of public visibility stop serving the old result.
- Compare old and projected reducer results for sides, transfers, weapons,
  multi-map series, unknown actors, null denominators and existing Rating weights.
- Concurrency, rollback, repeatable reads, migration replay and idempotent backfill
  require real PostgreSQL evidence; unit mocks are not a substitute.

Do not claim production egress reduction from local tests or a warm process alone.
