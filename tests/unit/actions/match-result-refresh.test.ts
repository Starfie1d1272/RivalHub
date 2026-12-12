import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSeasonAdmin: vi.fn(),
  deliver: vi.fn(),
  captureException: vi.fn(),
  correctMapScoreInTx: vi.fn(),
  applyResultCorrectionInTx: vi.fn(),
  correctSeriesAfterMapScoreChangeInTx: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  db: {
    query: { matchMaps: { findFirst: async () => ({ id: "map-1", matchId: "match-1" }) } },
    transaction: async <T>(work: (tx: object) => Promise<T>) => work({}),
  },
}));
vi.mock("@/lib/auth/session", () => ({
  requireSeasonAdmin: mocks.requireSeasonAdmin,
  auditActorId: () => "actor",
}));
vi.mock("@/lib/action-utils", () => ({
  getMatchOrThrow: async () => ({ id: "match-1", seasonId: "season-1" }),
  getSeasonOrThrow: async () => ({ slug: "season" }),
  actionError: (operation: string, error: unknown) => ({
    success: false,
    operation,
    error: String(error),
  }),
  failValidation: (message: string) => ({ success: false, error: message }),
}));
vi.mock("@/lib/matches/projection-invalidation/delivery", () => ({
  deliverMatchProjectionInvalidations: mocks.deliver,
}));
vi.mock("@/lib/observability/server", () => ({ captureException: mocks.captureException }));
vi.mock("@/lib/revalidation", () => ({
  revalidateMatchPaths: vi.fn(),
  revalidateSeasonPaths: vi.fn(),
  updatePublicSeasonTags: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/matches/result-rules", () => ({ validateMapScore: vi.fn() }));
vi.mock("@/lib/matches/map-score-correction", async () => {
  const { z } = await import("zod");
  return { correctMapScoreInTx: mocks.correctMapScoreInTx, mapCorrectionReviewSchema: z.any() };
});
vi.mock("@/lib/match-corrections/service", () => ({
  applyResultCorrectionInTx: mocks.applyResultCorrectionInTx,
  planResultCorrectionInTx: vi.fn(),
  recordRecoveryAdjudicationInTx: vi.fn(),
}));
vi.mock("@/lib/match-corrections/presentation", () => ({
  presentResultCorrectionPlan: vi.fn(),
}));
vi.mock("@/lib/matches/series-score-correction", async () => {
  const { z } = await import("zod");
  return {
    seriesCorrectionRequestSchema: z.any(),
    seriesCorrectionConfirmationSchema: z.any(),
    planSeriesAfterMapScoreChangeInTx: vi.fn(),
    correctSeriesAfterMapScoreChangeInTx: mocks.correctSeriesAfterMapScoreChangeInTx,
  };
});

import { correctMapScore } from "@/actions/matches/results";
import { applyMatchResultCorrection } from "@/actions/matches/corrections";
import { confirmSeriesMapCorrection } from "@/actions/matches/series-correction";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSeasonAdmin.mockResolvedValue({ userId: "actor" });
  mocks.applyResultCorrectionInTx.mockResolvedValue({
    alreadyApplied: false,
    winnerChanged: false,
    invalidatedDownstreamMatches: [],
    rolledBackToFinalized: null,
  });
  mocks.correctSeriesAfterMapScoreChangeInTx.mockResolvedValue({ finishedSlug: null });
});

it("keeps a committed map score correction readable when presentation invalidation fails", async () => {
  mocks.deliver.mockRejectedValue(new Error("cache dependency unavailable"));

  const result = await correctMapScore("map-1", 13, 11, { reason: "review" });

  expect(result).toMatchObject({ success: true });
  expect(mocks.correctMapScoreInTx).toHaveBeenCalled();
  expect(mocks.captureException).toHaveBeenCalledWith(
    "action.match_refresh_failure",
    expect.any(Error),
    { scope: "action", operation: "correctMapScore" },
  );
});

it("keeps a committed result correction and series correction readable after an invalidation failure", async () => {
  mocks.deliver.mockRejectedValue(new Error("cache dependency unavailable"));

  expect(await applyMatchResultCorrection("match-1", { scoreA: 2, scoreB: 1 })).toMatchObject({
    success: true,
    data: { alreadyApplied: false, invalidatedCount: 0 },
  });
  expect(mocks.captureException).toHaveBeenLastCalledWith(
    "action.match_refresh_failure",
    expect.any(Error),
    { scope: "action", operation: "applyMatchResultCorrection" },
  );

  expect(await confirmSeriesMapCorrection({ matchId: "match-1" })).toMatchObject({
    success: true,
  });
  expect(mocks.captureException).toHaveBeenLastCalledWith(
    "action.match_refresh_failure",
    expect.any(Error),
    { scope: "action", operation: "confirmSeriesMapCorrection" },
  );
});
