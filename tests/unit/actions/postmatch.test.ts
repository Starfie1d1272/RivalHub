import { beforeEach, describe, expect, it, vi } from "vitest";

const submitPostMatchReportInTxMock = vi.hoisted(() => vi.fn());
const addMatchCommentatorInTxMock = vi.hoisted(() => vi.fn());
const removeMatchCommentatorInTxMock = vi.hoisted(() => vi.fn());
const mutateMatchRecordingInTxMock = vi.hoisted(() => vi.fn());
const matchesFindFirstMock = vi.hoisted(() => vi.fn());
const seasonsFindFirstMock = vi.hoisted(() => vi.fn());
const transactionMock = vi.hoisted(() => vi.fn());
const requireSeasonAdminMock = vi.hoisted(() => vi.fn());
const auditActorIdMock = vi.hoisted(() => vi.fn());
const revokePostMatchSubmissionInTxMock = vi.hoisted(() => vi.fn());
const setMatchVideoUrlInTxMock = vi.hoisted(() => vi.fn());
const cancelMatchCommentaryInTxMock = vi.hoisted(() => vi.fn());
const claimMatchCommentaryInTxMock = vi.hoisted(() => vi.fn());
const revalidateMatchPathsMock = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", () => ({
  db: {
    select: () => ({
      from: () => ({
        leftJoin: () => ({
          where: () => ({
            limit: async () => {
              const match = await matchesFindFirstMock();
              const season = await seasonsFindFirstMock();
              return match ? [{ ...match, slug: season?.slug ?? null }] : [];
            },
          }),
        }),
      }),
    }),
    query: {
      matches: { findFirst: matchesFindFirstMock },
      seasons: { findFirst: seasonsFindFirstMock },
    },
    transaction: transactionMock,
  },
}));

vi.mock("@/lib/auth/session", () => ({
  requireSeasonAdmin: requireSeasonAdminMock,
  auditActorId: auditActorIdMock,
}));

vi.mock("@/lib/postmatch/service", () => ({
  addMatchCommentatorInTx: addMatchCommentatorInTxMock,
  mutateMatchRecordingInTx: mutateMatchRecordingInTxMock,
  cancelMatchCommentaryInTx: cancelMatchCommentaryInTxMock,
  claimMatchCommentaryInTx: claimMatchCommentaryInTxMock,
  removeMatchCommentatorInTx: removeMatchCommentatorInTxMock,
  revokePostMatchSubmissionInTx: revokePostMatchSubmissionInTxMock,
  setMatchVideoUrlInTx: setMatchVideoUrlInTxMock,
  submitPostMatchReportInTx: submitPostMatchReportInTxMock,
}));

vi.mock("@/lib/revalidation", () => ({
  revalidateMatchPaths: revalidateMatchPathsMock,
}));

import {
  submitPostMatchReport,
  addMatchCommentator,
  removeMatchCommentator,
  cancelMatchCommentary,
  claimMatchCommentary,
  mutateMatchRecording,
} from "@/actions/postmatch";
import { AppError, ErrorCode } from "@/lib/errors";

describe("post-match action revalidation", () => {
  const matchId = "00000000-0000-0000-0000-000000000001";

  beforeEach(() => {
    vi.clearAllMocks();
    matchesFindFirstMock.mockResolvedValue({ id: matchId, seasonId: "season-1" });
    seasonsFindFirstMock.mockResolvedValue({ slug: "major" });
    requireSeasonAdminMock.mockResolvedValue({ userId: "admin-1" });
    auditActorIdMock.mockReturnValue("admin-1");
    setMatchVideoUrlInTxMock.mockResolvedValue(undefined);
    transactionMock.mockImplementation(async (callback: (tx: unknown) => unknown) => callback({}));
  });

  it("authorizes confirmation and derives its actor without accepting client privilege flags", async () => {
    for (const code of [ErrorCode.UNAUTHORIZED, ErrorCode.FORBIDDEN]) {
      requireSeasonAdminMock.mockRejectedValueOnce(new AppError(code, "无权操作。"));
      expect(await submitPostMatchReport({ matchId })).toMatchObject({
        success: false,
        error: { code },
      });
    }
    for (const forged of [{ actorId: "other" }, { isSuperAdmin: true }, { role: "super_admin" }]) {
      expect(await submitPostMatchReport({ matchId, ...forged })).toMatchObject({
        success: false,
        error: { code: "VALIDATION_FAILED" },
      });
    }
    expect(transactionMock).not.toHaveBeenCalled();
    expect(await submitPostMatchReport({ matchId })).toEqual({
      success: true,
      data: { refreshPending: false },
    });
    expect(requireSeasonAdminMock).toHaveBeenLastCalledWith("season-1");
    expect(submitPostMatchReportInTxMock).toHaveBeenCalledExactlyOnceWith(
      {},
      { matchId, actorId: "admin-1" },
    );
    revalidateMatchPathsMock.mockImplementationOnce(() => {
      throw new Error("cache unavailable");
    });
    expect(await submitPostMatchReport({ matchId })).toEqual({
      success: true,
      data: { refreshPending: true },
    });
  });

  it("cancels only as the session user, rejects forged identities and preserves authorization failures", async () => {
    expect(await cancelMatchCommentary({ matchId })).toEqual({ success: true, data: undefined });
    expect(cancelMatchCommentaryInTxMock).toHaveBeenCalledExactlyOnceWith(
      {},
      { matchId, userId: "admin-1" },
    );
    expect(revalidateMatchPathsMock).toHaveBeenCalledWith("major", matchId);
    vi.clearAllMocks();
    for (const input of [
      { matchId, userId: matchId },
      { matchId, seasonId: matchId },
      { matchId: "invalid" },
    ]) {
      expect(await cancelMatchCommentary(input)).toMatchObject({
        success: false,
        error: { code: "VALIDATION_FAILED" },
      });
    }
    for (const code of [ErrorCode.UNAUTHORIZED, ErrorCode.FORBIDDEN]) {
      requireSeasonAdminMock.mockRejectedValueOnce(new AppError(code, "无权操作。"));
      expect(await cancelMatchCommentary({ matchId })).toMatchObject({
        success: false,
        error: { code },
      });
    }
    expect(transactionMock).not.toHaveBeenCalled();
    expect(revalidateMatchPathsMock).not.toHaveBeenCalled();
    cancelMatchCommentaryInTxMock.mockRejectedValueOnce(
      new AppError(ErrorCode.MATCH_INVALID_TRANSITION, "请联系管理员。"),
    );
    expect(await cancelMatchCommentary({ matchId })).toMatchObject({
      success: false,
      error: { code: "MATCH_INVALID_TRANSITION" },
    });
    expect(revalidateMatchPathsMock).not.toHaveBeenCalled();
  });

  it.each([ErrorCode.UNAUTHORIZED, ErrorCode.FORBIDDEN])(
    "does not write when season authorization fails with %s",
    async (code) => {
      requireSeasonAdminMock.mockRejectedValueOnce(new AppError(code, "无权认领本场比赛。"));
      expect(await claimMatchCommentary({ matchId })).toMatchObject({
        success: false,
        error: { code },
      });
      expect(transactionMock).not.toHaveBeenCalled();
      expect(revalidateMatchPathsMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["add", addMatchCommentator, addMatchCommentatorInTxMock],
    ["remove", removeMatchCommentator, removeMatchCommentatorInTxMock],
  ] as const)(
    "authorizes admin %s for the match season and uses the session audit actor",
    async (_name, action, service) => {
      const userId = "00000000-0000-0000-0000-000000000002";
      for (const code of [ErrorCode.UNAUTHORIZED, ErrorCode.FORBIDDEN]) {
        requireSeasonAdminMock.mockRejectedValueOnce(new AppError(code, "无权操作。"));
        expect(await action({ matchId, userId })).toMatchObject({
          success: false,
          error: { code },
        });
      }
      expect(transactionMock).not.toHaveBeenCalled();
      expect(service).not.toHaveBeenCalled();
      expect(revalidateMatchPathsMock).not.toHaveBeenCalled();
      expect(await action({ matchId, userId, actorId: "forged" })).toEqual({
        success: true,
        data: { refreshPending: false },
      });
      expect(requireSeasonAdminMock).toHaveBeenLastCalledWith("season-1");
      expect(service).toHaveBeenCalledExactlyOnceWith({}, { matchId, userId, actorId: "admin-1" });
      expect(revalidateMatchPathsMock).toHaveBeenCalledWith("major", matchId);
    },
  );

  it("validates recording data and derives the actor from the current season session", async () => {
    const recording = {
      id: matchId,
      commentatorUserId: matchId,
      title: "图一",
      url: "https://video.example/1",
    };
    expect(await mutateMatchRecording({ matchId, command: { kind: "save", recording } })).toEqual({
      success: true,
      data: { refreshPending: false },
    });
    expect(mutateMatchRecordingInTxMock).toHaveBeenCalledWith(
      {},
      { matchId, actorId: "admin-1", command: { kind: "save", recording } },
    );
    vi.clearAllMocks();
    expect(
      await mutateMatchRecording({
        matchId,
        actorId: "forged",
        command: { kind: "save", recording },
      }),
    ).toMatchObject({ success: false });
    expect(
      await mutateMatchRecording({
        matchId,
        command: { kind: "save", recording: { ...recording, url: "javascript:alert(1)" } },
      }),
    ).toMatchObject({ success: false });
    expect(transactionMock).not.toHaveBeenCalled();
    requireSeasonAdminMock.mockRejectedValueOnce(new AppError(ErrorCode.FORBIDDEN, "无权操作。"));
    expect(
      await mutateMatchRecording({ matchId, command: { kind: "remove", id: matchId } }),
    ).toMatchObject({ success: false, error: { code: "FORBIDDEN" } });
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("keeps a recording COMMIT successful when postcommit invalidation fails", async () => {
    revalidateMatchPathsMock.mockImplementationOnce(() => {
      throw new Error("cache unavailable");
    });
    const result = await mutateMatchRecording({
      matchId,
      command: { kind: "remove", id: matchId },
    });
    expect(result).toEqual({ success: true, data: { refreshPending: true } });
    expect(transactionMock).toHaveBeenCalledOnce();
  });
});
