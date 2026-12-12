import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ingestReliable: vi.fn(),
  ingestReliableV2: vi.fn(),
  deliver: vi.fn(),
  revalidateMatchPaths: vi.fn(),
  revalidatePath: vi.fn(),
  invalidateLiveBeforeBoundary: vi.fn(),
  captureException: vi.fn(),
  rows: [] as { slug: string }[],
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/mizar/installation", () => ({
  authenticateMizar: async () => ({
    id: "installation-1",
    competitionId: "11111111-1111-4111-8111-111111111111",
    authorizedByUserId: "actor",
  }),
  readMizarCredentialHash: vi.fn(),
  revokeMizarInstallation: vi.fn(),
}));
vi.mock("@/lib/mizar/stats", () => ({ loadBroadcastStats: vi.fn() }));
vi.mock("@/lib/mizar/context", () => ({
  loadMizarMatchDocument: vi.fn(),
  loadMizarScheduleWindow: vi.fn(),
}));
vi.mock("@/lib/mizar/source", async () => {
  const { z } = await import("zod");
  return {
    claimMizarSource: vi.fn(),
    recoverMizarClaim: vi.fn(),
    recoverLegacyMizarClaim: vi.fn(),
    releaseMizarSource: vi.fn(),
    renewMizarSource: vi.fn(),
    readMizarSourceStatus: vi.fn(),
    claimRecoverySchema: z.any(),
    legacyClaimRecoverySchema: z.any(),
    sourceClaimSchema: z.any(),
    sourceReleaseSchema: z.any(),
    sourceStatusSchema: z.any(),
  };
});
vi.mock("@/lib/mizar/reliable", () => ({ ingestMizarReliable: mocks.ingestReliable }));
vi.mock("@/lib/mizar/reliable-v2", () => ({ ingestMizarReliableV2: mocks.ingestReliableV2 }));
vi.mock("@/lib/mizar/live", () => ({ ingestMizarLive: vi.fn() }));
vi.mock("@/lib/runtime/live-snapshots", () => ({
  invalidateLiveBeforeBoundary: mocks.invalidateLiveBeforeBoundary,
}));
vi.mock("@/lib/mizar/http", () => ({
  withMizarRequest: async (
    _request: Request,
    _route: string,
    operation: string,
    handler: (diagnostics: { operation: string; phase: string; requestId: string }) => unknown,
  ) => handler({ operation, phase: "auth", requestId: "test-request" }),
  mizarContextResponse: vi.fn(),
  readBoundedMizarJson: async (request: Request) => request.json(),
}));
vi.mock("@/lib/matches/projection-invalidation/delivery", () => ({
  deliverMatchProjectionInvalidations: mocks.deliver,
}));
vi.mock("@/lib/revalidation", () => ({ revalidateMatchPaths: mocks.revalidateMatchPaths }));
vi.mock("@/db/client", () => ({
  db: { select: () => ({ from: () => ({ where: async () => mocks.rows }) }) },
}));
vi.mock("@/lib/observability/server", () => ({
  recordLiveIngestStage: vi.fn(),
  captureException: mocks.captureException,
}));

import { POST } from "@/app/api/mizar/[operation]/route";
import { RELIABLE_EVENT_SCHEMA_VERSION } from "@/lib/mizar/protocol";

const matchId = "22222222-2222-4222-8222-222222222222";

const event = {
  schemaVersion: RELIABLE_EVENT_SCHEMA_VERSION,
  idempotencyKey: "reliable-fixture-1",
  cursor: {
    producerInstanceId: "producer-fixture",
    liveSessionId: null,
    runtimeSeq: 1,
    programSourceGeneration: 0,
    programReceiveSequence: null,
    mapEpoch: 1,
  },
  observedAt: "2026-09-28T00:00:00.000Z",
  matchId,
  competitionId: "11111111-1111-4111-8111-111111111111",
  contextRevision: "context-fixture",
  mapId: null,
  mapName: null,
  entryAId: "33333333-3333-4333-8333-333333333333",
  entryBId: "44444444-4444-4444-8444-444444444444",
  evidence: {
    identity: "matched",
    telemetryFresh: true,
    contextFresh: true,
    source: "runtime-transition",
  },
  kind: "match_started",
  payload: {},
};

function post(operation: "reliable" | "reliable-v2", body: unknown) {
  return POST(
    new Request(`http://fixture/api/mizar/${operation}`, {
      method: "POST",
      headers: { authorization: "Bearer fixture", "x-rivalhub-authority": "1" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ operation }) },
  );
}

const cases = [
  {
    operation: "reliable" as const,
    body: { event, lineupSteam64: [] },
    ingest: mocks.ingestReliable,
  },
  {
    operation: "reliable-v2" as const,
    body: { matchId },
    ingest: mocks.ingestReliableV2,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rows = [{ slug: "fixture-season" }];
});

it.each(cases)(
  "returns the committed $operation receipt when presentation invalidation fails",
  async ({ operation, body, ingest }) => {
    const outcome = { outcome: "canonicalized", duplicate: false };
    ingest.mockResolvedValue(outcome);
    mocks.deliver.mockRejectedValue(new Error("cache dependency unavailable"));

    const response = await post(operation, body);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(outcome);
    expect(mocks.captureException).toHaveBeenCalledWith(
      "mizar.reliable.invalidation_failed",
      expect.any(Error),
      expect.objectContaining({ retryable: true }),
    );
  },
);

it.each(cases)(
  "skips presentation invalidation for a duplicate $operation replay",
  async ({ operation, body, ingest }) => {
    const outcome = { outcome: "canonicalized", duplicate: true };
    ingest.mockResolvedValue(outcome);

    const response = await post(operation, body);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(outcome);
    expect(mocks.deliver).not.toHaveBeenCalled();
    expect(mocks.revalidateMatchPaths).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  },
);
