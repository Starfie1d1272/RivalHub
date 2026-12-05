import { webcrypto } from "node:crypto";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import {
  recordingReadbackVersion,
  rosterReadbackVersion,
  timeReadbackVersion,
} from "@/lib/matches/operation-readback";
Object.defineProperty(globalThis.crypto, "subtle", { configurable: true, value: webcrypto.subtle });
const mocks = vi.hoisted(() => ({
  recording: vi.fn(),
  recordings: vi.fn(),
  respond: vi.fn(),
  proposal: vi.fn(),
  submit: vi.fn(),
  roster: vi.fn(),
}));
vi.mock("@/actions/postmatch", () => ({
  mutateMatchRecording: mocks.recording,
  getMatchRecordingReadback: mocks.recordings,
}));
vi.mock("@/actions/matches/scheduling", () => ({
  respondToTimeProposal: mocks.respond,
  getTimeProposalReadback: mocks.proposal,
  proposeMatchTime: vi.fn(),
  forceSetMatchTime: vi.fn(),
}));
vi.mock("@/actions/matches/roster", () => ({
  submitMatchRoster: mocks.submit,
  getMatchRosterReadback: mocks.roster,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/telemetry/client", async (original) => ({
  ...(await original<typeof import("@/lib/telemetry/client")>()),
  observeAction: (_: string, action: unknown) => action,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
import { MatchRecordingEditor } from "@/components/matches/MatchRecordingEditor";
import { MatchTimeNegotiation } from "@/components/matches/MatchTimeNegotiation";
import { MatchRosterForm } from "@/components/matches/MatchRosterForm";
beforeEach(() => vi.resetAllMocks());
const rows = ["a", "b"].map((id) => ({
  id,
  commentatorUserId: "person",
  title: id,
  url: `https://example.test/${id}`,
}));
it("compares recording relative order and never replays even when a later read matches", async () => {
  mocks.recording.mockRejectedValue(new TypeError("lost ACK"));
  const user = userEvent.setup();
  render(
    <MatchRecordingEditor
      matchId="match"
      commentators={[{ userId: "person", name: "Caster" }]}
      recordings={rows}
    />,
  );
  await user.click(screen.getByRole("button", { name: "下移 a" }));
  const read = await screen.findByRole("button", { name: "读取当前录像与顺序" });
  mocks.recordings.mockResolvedValue({
    success: true,
    data: { matchId: "match", value: rows, version: await recordingReadbackVersion("match", rows) },
  });
  await user.click(read);
  expect(await screen.findByRole("status")).toHaveTextContent("与原请求不同");
  const reversed = [...rows].reverse();
  mocks.recordings.mockResolvedValue({
    success: true,
    data: {
      matchId: "match",
      value: reversed,
      version: await recordingReadbackVersion("match", reversed),
    },
  });
  await user.click(read);
  expect(await screen.findByRole("status")).toHaveTextContent("与原请求完整一致");
  expect(screen.getByRole("status")).toHaveTextContent("不证明原请求提交归属");
  expect(screen.getByRole("button", { name: "下移 a" })).toBeDisabled();
  expect(mocks.recording).toHaveBeenCalledOnce();
});
it("retains recording draft and stable original ID after unknown save and readback", async () => {
  mocks.recording.mockRejectedValue(new TypeError("lost ACK"));
  const user = userEvent.setup();
  render(
    <MatchRecordingEditor
      matchId="match"
      commentators={[{ userId: "person", name: "Caster" }]}
      recordings={[]}
    />,
  );
  await user.type(screen.getByLabelText("Caster录像标题"), "Draft");
  await user.type(screen.getByLabelText("Caster录像链接"), "https://example.test/draft");
  await user.click(screen.getByRole("button", { name: "添加录像" }));
  const read = await screen.findByRole("button", { name: "读取原录像核对" });
  const draft = mocks.recording.mock.calls[0]![0].command.recording;
  const changed = [{ ...draft, title: "Other" }];
  mocks.recordings.mockResolvedValue({
    success: true,
    data: {
      matchId: "match",
      value: changed,
      version: await recordingReadbackVersion("match", changed),
    },
  });
  await user.click(read);
  expect(await screen.findByRole("status")).toHaveTextContent("与原请求不同");
  expect(screen.getByLabelText("Caster录像标题")).toHaveValue("Draft");
  expect(screen.getByRole("button", { name: "添加录像" })).toBeDisabled();
  expect(draft.id).toBeTruthy();
  expect(mocks.recording).toHaveBeenCalledOnce();
});
it("checks original proposal identity and resolution rather than scheduled time alone", async () => {
  mocks.respond.mockRejectedValue(new TypeError("lost ACK"));
  const user = userEvent.setup();
  const proposedTime = new Date(Date.now() + 10800000);
  render(
    <MatchTimeNegotiation
      matchId="match"
      isCaptainA
      isCaptainB={false}
      isAdmin={false}
      currentScheduledAt={null}
      currentCompletionDeadline={null}
      hasSubmittedRoster
      initialProposals={[
        {
          id: "original",
          status: "pending",
          proposedTime,
          responseAt: null,
          rejectReason: null,
          createdAt: new Date(),
          isMine: false,
        },
      ]}
    />,
  );
  await user.click(screen.getByRole("button", { name: "接受" }));
  const read = await screen.findByRole("button", { name: "读取原提议核对" });
  const value = {
    proposalId: "other",
    status: "pending",
    resolution: null,
    proposedTime: proposedTime.toISOString(),
    scheduledAt: proposedTime.toISOString(),
    rejectReason: null,
  };
  mocks.proposal.mockResolvedValue({
    success: true,
    data: { matchId: "match", value, version: await timeReadbackVersion("match", value) },
  });
  await user.click(read);
  expect(await screen.findByRole("status")).toHaveTextContent("与原请求不同");
  expect(mocks.proposal).toHaveBeenCalledWith("original");
  expect(screen.getByRole("button", { name: "接受" })).toBeDisabled();
  expect(mocks.respond).toHaveBeenCalledOnce();
});
it("checks full roster including substitute and representative while preserving the unknown draft", async () => {
  mocks.submit.mockRejectedValue(new TypeError("lost ACK"));
  const user = userEvent.setup();
  const members = Array.from({ length: 6 }, (_, i) => ({
    id: `p${i}`,
    userId: `u${i}`,
    displayName: `Player${i}`,
    personaName: null,
    perfectName: null,
    primaryPosition: "rifler",
  }));
  render(
    <MatchRosterForm
      matchId="match"
      teamMembers={members}
      hasExistingRoster={false}
      matchStatus="scheduled"
      rosterStatus={null}
      initialStarterIds={members.slice(0, 5).map((row) => row.id)}
      initialSubstituteIds={["p5"]}
      initialVetoRepresentativeEventRosterMemberId="p0"
    />,
  );
  await user.click(screen.getByRole("button", { name: "提交名单" }));
  const read = await screen.findByRole("button", { name: "读取当前名单核对" });
  const value = {
    rosterId: "exists",
    status: "submitted",
    starterIds: members.slice(0, 5).map((row) => row.id),
    substituteIds: [],
    vetoRepresentativeEventRosterMemberId: "p1",
  };
  mocks.roster.mockResolvedValue({
    success: true,
    data: {
      matchId: "match",
      entryId: "entry",
      value,
      version: await rosterReadbackVersion("match", value),
    },
  });
  await user.click(read);
  expect(await screen.findByRole("status")).toHaveTextContent("与原请求不同");
  expect(screen.getByRole("button", { name: "提交名单" })).toBeDisabled();
  expect(mocks.submit).toHaveBeenCalledOnce();
});
