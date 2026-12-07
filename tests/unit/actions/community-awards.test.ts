import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  award: vi.fn(),
  season: vi.fn(),
  requireSeasonAdmin: vi.fn(),
  getCurrentUserAuthorization: vi.fn(),
  requireAuth: vi.fn(),
  auditActorId: vi.fn(),
  transaction: vi.fn(),
  verifyCommunityAwardEvidenceInTx: vi.fn(),
  updateApprovedCommunityAwardDetailsInTx: vi.fn(),
}));
vi.mock("@/db/client", () => ({
  db: {
    query: { communityAwards: { findFirst: mocks.award }, seasons: { findFirst: mocks.season } },
    transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/auth/session", () => ({
  requireSeasonAdmin: mocks.requireSeasonAdmin,
  getCurrentUserAuthorization: mocks.getCurrentUserAuthorization,
  requireAuth: mocks.requireAuth,
  auditActorId: mocks.auditActorId,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/community-awards/service", () => ({
  configureCommunityAwardInTx: vi.fn(),
  verifyCommunityAwardEvidenceInTx: mocks.verifyCommunityAwardEvidenceInTx,
  updateApprovedCommunityAwardDetailsInTx: mocks.updateApprovedCommunityAwardDetailsInTx,
}));
import {
  configureCommunityAward,
  updateApprovedCommunityAwardDetails,
  verifyCommunityAwardEvidence,
} from "@/actions/community-awards";
import { AppError, ErrorCode } from "@/lib/errors";

const awardId = "11111111-1111-4111-8111-111111111111",
  seasonId = "22222222-2222-4222-8222-222222222222",
  sponsorId = "33333333-3333-4333-8333-333333333333",
  otherUserId = "44444444-4444-4444-8444-444444444444",
  adminId = "55555555-5555-4555-8555-555555555555";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.award.mockResolvedValue({ id: awardId, seasonId, submittedByUserId: sponsorId });
  mocks.season.mockResolvedValue({ id: seasonId, slug: "isolated" });
  mocks.requireSeasonAdmin.mockRejectedValue(new AppError(ErrorCode.FORBIDDEN, "无本届管理权限"));
  mocks.getCurrentUserAuthorization.mockResolvedValue({
    userId: otherUserId,
    email: "other@example.com",
    role: "user",
    seasonIds: [],
  });
  mocks.requireAuth.mockResolvedValue({ userId: otherUserId, email: "other@example.com" });
  mocks.auditActorId.mockImplementation((session: { userId: string }) => session.userId);
  mocks.transaction.mockImplementation((fn: (tx: unknown) => Promise<unknown>) => fn({}));
});

describe("community award administrator and sponsor boundaries", () => {
  it("checks this award's season before changing its settlement policy", async () => {
    const result = await configureCommunityAward({
      awardId,
      recipientPolicy: "single",
      recipientLimit: 1,
      settlementPolicy: "event_verified",
      settlementStageKey: null,
      reason: "规则确认",
      expectedVersion: 0,
    });
    expect(result).toMatchObject({ success: false, error: { code: "FORBIDDEN" } });
    expect(mocks.requireSeasonAdmin).toHaveBeenCalledWith(seasonId);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated and unauthorized callers when verifying evidence and rejects an absent version", async () => {
    const input = { awardId, evidenceId: awardId, status: "eligible", note: "核验通过" };
    expect(await verifyCommunityAwardEvidence(input)).toMatchObject({ success: false });
    expect(mocks.getCurrentUserAuthorization).not.toHaveBeenCalled();

    mocks.getCurrentUserAuthorization.mockResolvedValueOnce(null);
    expect(await verifyCommunityAwardEvidence({ ...input, expectedVersion: 0 })).toMatchObject({
      success: false,
      error: { code: "UNAUTHORIZED" },
    });

    expect(await verifyCommunityAwardEvidence({ ...input, expectedVersion: 0 })).toMatchObject({
      success: false,
      error: { code: "FORBIDDEN" },
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("allows the award sponsor to verify evidence with isAdmin=false", async () => {
    mocks.getCurrentUserAuthorization.mockResolvedValue({
      userId: sponsorId,
      email: "sponsor@example.com",
      role: "user",
      seasonIds: [],
    });
    mocks.verifyCommunityAwardEvidenceInTx.mockResolvedValue({ seasonId });
    const result = await verifyCommunityAwardEvidence({
      awardId,
      evidenceId: awardId,
      status: "eligible",
      note: "发起人确认符合 1v5 条件",
      expectedVersion: 2,
    });
    expect(result).toEqual({ success: true, data: undefined });
    expect(mocks.verifyCommunityAwardEvidenceInTx).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        awardId,
        evidenceId: awardId,
        status: "eligible",
        actorId: sponsorId,
        expectedVersion: 2,
        isAdmin: false,
      }),
    );
  });

  it("allows a season admin to verify evidence with isAdmin=true", async () => {
    mocks.getCurrentUserAuthorization.mockResolvedValue({
      userId: adminId,
      email: "admin@example.com",
      role: "user",
      seasonIds: [seasonId],
    });
    mocks.verifyCommunityAwardEvidenceInTx.mockResolvedValue({ seasonId });
    const result = await verifyCommunityAwardEvidence({
      awardId,
      evidenceId: awardId,
      status: "ineligible",
      note: "管理员复核不通过",
      expectedVersion: 3,
    });
    expect(result).toEqual({ success: true, data: undefined });
    expect(mocks.verifyCommunityAwardEvidenceInTx).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        awardId,
        evidenceId: awardId,
        status: "ineligible",
        actorId: adminId,
        expectedVersion: 3,
        isAdmin: true,
      }),
    );
  });

  it("allows the award sponsor to update approved award details without touching condition", async () => {
    mocks.requireAuth.mockResolvedValue({ userId: sponsorId, email: "sponsor@example.com" });
    mocks.updateApprovedCommunityAwardDetailsInTx.mockResolvedValue({ seasonId });
    const result = await updateApprovedCommunityAwardDetails({
      awardId,
      name: "挽狂澜于既倒（加码）",
      prize: "新增联名卡牌 + AWP 树蝰",
      supplementaryNote: "加码说明",
    });
    expect(result).toEqual({ success: true, data: undefined });
    expect(mocks.updateApprovedCommunityAwardDetailsInTx).toHaveBeenCalledWith(
      {},
      {
        awardId,
        name: "挽狂澜于既倒（加码）",
        prize: "新增联名卡牌 + AWP 树蝰",
        supplementaryNote: "加码说明",
        submitterId: sponsorId,
      },
    );
  });

  it("rejects empty name or prize when updating approved award details", async () => {
    const result = await updateApprovedCommunityAwardDetails({
      awardId,
      name: "   ",
      prize: "AWP",
      supplementaryNote: null,
    });
    expect(result).toMatchObject({ success: false });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
