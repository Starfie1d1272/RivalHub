import { beforeEach, expect, it, vi } from "vitest";
import { ingestMizarLive } from "@/lib/mizar/live";
import snapshot from "../../../fixtures/contracts/mizar-live-snapshot-v1.radar.json";

const transaction = vi.hoisted(() => vi.fn());
const storeLiveSnapshot = vi.hoisted(() => vi.fn(() => true));
const recordLiveDropReason = vi.hoisted(() => vi.fn());
vi.mock("@/db/client", () => ({ db: { transaction } }));
vi.mock("@/lib/runtime/live-snapshots", () => ({ storeLiveSnapshot }));
vi.mock("@/lib/observability/server", () => ({
  recordLiveDropReason,
  recordLiveIngestOutcome: vi.fn(),
  recordLiveIngestStage: vi.fn(),
}));

function ingest(matchId: string, ageMs = 0) {
  return ingestMizarLive(
    "test-credential",
    {
      ...snapshot,
      matchId,
      cursor: { ...snapshot.cursor, liveSessionId: "live-session" },
    },
    1,
    performance.now() - ageMs,
  );
}

type Authority = {
  installationId: string | null;
  match: {
    id: string;
    status: string;
    format: string;
    entryAId: string;
    entryBId: string;
  } | null;
  publicMatch: boolean;
  mapCompleted: boolean;
  source: {
    installationId: string;
    authorityRevision: number;
    producerInstanceId: string;
    liveSessionId: string;
    currentMapId: string | null;
    leaseExpiresAt: string;
  } | null;
  identities: Record<string, string>;
};

const authority = (overrides: Partial<Authority> = {}): Authority => ({
  installationId: "install-1",
  match: {
    id: "match-1",
    status: "in_progress",
    format: "bo3",
    entryAId: "team-a",
    entryBId: "team-b",
  },
  publicMatch: true,
  mapCompleted: false,
  source: {
    installationId: "install-1",
    authorityRevision: 1,
    producerInstanceId: "fixture-producer",
    liveSessionId: "live-session",
    currentMapId: null,
    leaseExpiresAt: new Date(Date.now() + 60_000).toISOString(),
  },
  identities: {},
  ...overrides,
});

function replyWith(row: Authority) {
  transaction.mockImplementationOnce(async (callback: (tx: unknown) => unknown) =>
    callback({
      execute: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ acquired: true }] })
        .mockResolvedValueOnce({ rows: [row] }),
    }),
  );
}

beforeEach(() => {
  transaction.mockReset();
  storeLiveSnapshot.mockClear();
  recordLiveDropReason.mockClear();
});

it("drops an expired frame before requesting a connection", async () => {
  await expect(ingest("match-1", 501)).resolves.toEqual({
    accepted: false,
    reason: "frame_expired",
  });
  expect(transaction).not.toHaveBeenCalled();
});

it("admits only one frame per match and four transactions total, releasing slots even after errors", async () => {
  const held = Promise.withResolvers<{ accepted: boolean }>();
  const failed = Promise.withResolvers<{ accepted: boolean }>();
  transaction.mockReturnValueOnce(failed.promise).mockReturnValue(held.promise);
  const first = ingest("match-1");
  await expect(ingest("match-1")).resolves.toEqual({ accepted: false, reason: "contended" });
  const others = ["match-2", "match-3", "match-4"].map((id) => ingest(id));
  await expect(ingest("match-5")).resolves.toEqual({ accepted: false, reason: "contended" });
  expect(transaction).toHaveBeenCalledTimes(4);

  failed.reject(new Error("connection unavailable"));
  await expect(first).rejects.toThrow("connection unavailable");
  transaction.mockResolvedValueOnce({ accepted: true });
  await expect(ingest("match-1")).resolves.toEqual({ accepted: true });
  expect(transaction).toHaveBeenCalledTimes(5);

  held.resolve({ accepted: true });
  await Promise.all(others);
  await expect(ingest("match-5")).resolves.toEqual({ accepted: true });
});

it("keeps source authority failures at 403", async () => {
  replyWith(
    authority({
      source: {
        ...authority().source!,
        producerInstanceId: "another-producer",
      },
    }),
  );
  await expect(ingest("match-1")).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(storeLiveSnapshot).not.toHaveBeenCalled();

  replyWith(authority({ source: null }));
  await expect(ingest("match-1")).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(storeLiveSnapshot).not.toHaveBeenCalled();
});

it("drops an inapplicable match as 200 and records the concrete reason", async () => {
  replyWith(
    authority({
      match: {
        ...authority().match!,
        status: "completed",
      },
    }),
  );
  await expect(ingest("match-1")).resolves.toEqual({ accepted: false, reason: "delivery_dropped" });
  expect(recordLiveDropReason).toHaveBeenCalledWith("match_not_in_progress");
});

it("drops stale capability facts without rejecting the Mizar stream", async () => {
  const cases = [
    { capability: { telemetryFresh: false }, reason: "telemetry_stale" },
    { capability: { contextFresh: false }, reason: "context_stale" },
    { capability: { identity: "mismatch" }, reason: "identity_unmatched" },
    { capability: { canonicalTeams: false }, reason: "teams_uncanonical" },
  ] as const;
  for (const item of cases) {
    const frame = {
      ...snapshot,
      matchId: "match-1",
      cursor: { ...snapshot.cursor, liveSessionId: "live-session" },
      capability: { ...snapshot.capability, ...item.capability },
    };
    replyWith(authority());
    await expect(ingestMizarLive("test-credential", frame, 1)).resolves.toEqual({
      accepted: false,
      reason: "delivery_dropped",
    });
    expect(recordLiveDropReason).toHaveBeenLastCalledWith(item.reason);
  }
});

it("records each final publication drop reason without a per-frame log", async () => {
  replyWith(authority({ publicMatch: false }));
  await expect(ingest("match-1")).resolves.toEqual({ accepted: false, reason: "delivery_dropped" });
  expect(recordLiveDropReason).toHaveBeenLastCalledWith("public_match_unavailable");

  replyWith(authority({ mapCompleted: true }));
  await expect(ingest("match-1")).resolves.toEqual({ accepted: false, reason: "delivery_dropped" });
  expect(recordLiveDropReason).toHaveBeenLastCalledWith("map_completed");

  replyWith(authority({ source: { ...authority().source!, currentMapId: "another-map" } }));
  await expect(ingest("match-1")).resolves.toEqual({ accepted: false, reason: "delivery_dropped" });
  expect(recordLiveDropReason).toHaveBeenLastCalledWith("map_mismatch");

  storeLiveSnapshot.mockReturnValueOnce(false);
  replyWith(authority());
  await expect(ingest("match-1")).resolves.toEqual({ accepted: false, reason: "delivery_dropped" });
  expect(recordLiveDropReason).toHaveBeenLastCalledWith("store_rejected");
});

it("accepts an in-progress frame when a player is missing from the confirmed lineup", async () => {
  replyWith(authority());
  await expect(ingest("match-1")).resolves.toEqual({ accepted: true });
  expect(snapshot.capability.lineupComplete).toBe(false);
  expect(storeLiveSnapshot).toHaveBeenCalledTimes(1);
});
