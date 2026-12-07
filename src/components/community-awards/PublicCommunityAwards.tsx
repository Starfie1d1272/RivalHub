"use client";
import { PlayerProfileLink } from "@/components/players/PlayerProfileLink";
import React, { useState, useTransition } from "react";
import { toast } from "sonner";

import Link from "next/link";
import type { Route } from "next";
import { updateApprovedCommunityAwardDetails as telemetry_updateApprovedCommunityAwardDetails } from "@/actions/community-awards";
import { Panel, StatusPill } from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogDescription,
} from "@/components/ui/dialog";
import { isHttpUrl } from "@/lib/external-url";
import { observeAction } from "@/lib/telemetry/client";
import { CommunityAwardEvidenceReview } from "./CommunityAwardAdminControls";
import { CommunityAwardsBoard } from "./CommunityAwardsBoard";
import { CommunityAwardEvidenceOptions } from "./CommunityAwardEvidenceOptions";
import { CommunityAwardSubmissionForm } from "./CommunityAwardSubmissionForm";
import type { CommunityAwardModel } from "@/lib/community-awards/data";

const updateApprovedCommunityAwardDetails = observeAction(
  "community-awards.updateApprovedCommunityAwardDetails",
  telemetry_updateApprovedCommunityAwardDetails,
);

const EVIDENCE_STATUS = {
  pending: "待核验",
  eligible: "符合条件",
  ineligible: "不符合条件",
} as const;

function ApprovedAwardEditDialog({ award }: { award: CommunityAwardModel }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState({
    name: award.name,
    prize: award.prize,
    supplementaryNote: award.supplementaryNote ?? "",
  });

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setForm({
        name: award.name,
        prize: award.prize,
        supplementaryNote: award.supplementaryNote ?? "",
      });
    }
  }

  function submit() {
    startTransition(async () => {
      const result = await updateApprovedCommunityAwardDetails({
        awardId: award.id,
        name: form.name,
        prize: form.prize,
        supplementaryNote: form.supplementaryNote.trim() || null,
      });
      if (result.success) {
        toast.success("社区奖信息已更新。");
        setOpen(false);
      } else {
        toast.error(result.error?.message ?? "更新失败。");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          编辑奖品/说明
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>编辑已公开社区奖</DialogTitle>
          <DialogDescription>
            可修改奖项名称、奖品与补充说明；已公开的获奖条件保持锁定，如需变更请联系赛事管理员。
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="grid gap-3">
            <Input
              aria-label="奖项名称"
              placeholder="奖项名称"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
            <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs text-[var(--color-fg-mid)]">
              <p className="font-medium text-[var(--color-fg)]">获奖条件（已公开锁定）</p>
              <p className="mt-1 whitespace-pre-wrap">{award.condition}</p>
            </div>
            <Input
              aria-label="奖品"
              placeholder="奖品"
              value={form.prize}
              onChange={(event) => setForm({ ...form, prize: event.target.value })}
            />
            <Textarea
              aria-label="补充说明（选填）"
              placeholder="补充说明（选填）"
              value={form.supplementaryNote}
              onChange={(event) => setForm({ ...form, supplementaryNote: event.target.value })}
            />
            <Button
              disabled={!form.name.trim() || !form.prize.trim() || isPending}
              onClick={submit}
            >
              保存修改
            </Button>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function PublicCommunityAwards({
  seasonId,
  seasonSlug,
  hasEnded,
  awards,
  currentUserId,
  candidates,
  matches,
}: {
  seasonId: string;
  seasonSlug: string;
  hasEnded: boolean;
  awards: CommunityAwardModel[];
  currentUserId: string | null;
  candidates: import("@/lib/community-awards/read-model").SeasonAwardCandidate[];
  matches: { id: string; label: string }[];
}) {
  const shared = { seasonId, currentUserId, candidates, matches, isAdmin: false };
  const groups = [
    { title: "进行中", statuses: ["approved"] },
    { title: "已结奖", statuses: ["awarded"] },
    { title: "未颁 / 取消", statuses: ["not_awarded", "cancelled", "withdrawn"] },
  ];
  const own = awards.filter(
    (award) =>
      award.submittedByUserId === currentUserId &&
      ["pending_review", "rejected"].includes(award.status),
  );
  return (
    <div className="space-y-8">
      {currentUserId ? (
        <Dialog>
          <DialogTrigger asChild>
            <Button>提出社区奖</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>提出社区奖</DialogTitle>
              <DialogDescription>说明奖项条件与奖品，提交给赛事方审核。</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <CommunityAwardSubmissionForm seasonId={seasonId} />
            </DialogBody>
          </DialogContent>
        </Dialog>
      ) : (
        <Button asChild>
          <Link href={`/login?next=${encodeURIComponent(`/${seasonSlug}/community-awards`)}`}>
            登录后提出社区奖
          </Link>
        </Button>
      )}
      {groups.map((group) => {
        const items = awards.filter((award) => group.statuses.includes(award.status));
        if (!items.length) return null;
        return (
          <section key={group.title} className="space-y-4">
            <h2 className="text-xl font-semibold">{group.title}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((award) => {
                const isSponsor = Boolean(
                  currentUserId && award.submittedByUserId === currentUserId,
                );
                const visibleEvidence = award.evidence ?? [];
                return (
                  <Panel key={award.id} contentClassName="space-y-3 p-5">
                    <h3 className="text-lg font-bold">{award.name}</h3>
                    {award.status === "awarded" && (
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {award.recipients.map((recipient) =>
                          recipient.target ? (
                            <Link
                              key={recipient.userId}
                              className="text-xl font-bold text-[var(--color-accent)]"
                              href={recipient.target as Route}
                            >
                              {recipient.name}
                            </Link>
                          ) : (
                            <span key={recipient.userId} className="text-xl font-bold">
                              {recipient.name}
                            </span>
                          ),
                        )}
                      </div>
                    )}
                    <StatusPill
                      label={
                        award.status === "approved"
                          ? "征集候选证据"
                          : award.status === "awarded"
                            ? "已结奖"
                            : award.status === "not_awarded"
                              ? "本届不颁"
                              : award.status === "withdrawn"
                                ? "已撤回"
                                : "已取消"
                      }
                      tone="neutral"
                    />
                    <p className="text-sm">{award.condition}</p>
                    <p className="text-sm text-[var(--color-fg-mid)]">奖品 · {award.prize}</p>
                    {award.outcomeNote && <p className="text-sm">{award.outcomeNote}</p>}
                    <details className="text-sm">
                      <summary className="cursor-pointer text-[var(--color-fg-mid)]">
                        奖项说明
                      </summary>
                      <p className="mt-2">
                        发起人 ·{" "}
                        {award.submitterPlayerUserId ? (
                          <PlayerProfileLink userId={award.submitterPlayerUserId}>
                            {award.submitterName}
                          </PlayerProfileLink>
                        ) : (
                          award.submitterName
                        )}
                      </p>
                      {award.supplementaryNote && <p>{award.supplementaryNote}</p>}
                      {award.publicNote && <p>{award.publicNote}</p>}
                    </details>
                    {award.status === "approved" && currentUserId && (
                      <div className="flex flex-wrap gap-2">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button size="sm" variant="outline">
                              提交候选证据
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>{award.name} · 候选证据</DialogTitle>
                              <DialogDescription>候选人可为本届赛事相关人员。</DialogDescription>
                            </DialogHeader>
                            <DialogBody>
                              <CommunityAwardEvidenceOptions
                                awardId={award.id}
                                seasonSlug={seasonSlug}
                              />
                            </DialogBody>
                          </DialogContent>
                        </Dialog>
                        {isSponsor && <ApprovedAwardEditDialog award={award} />}
                      </div>
                    )}
                    {(isSponsor || visibleEvidence.length > 0) && (
                      <details className="border-t border-[var(--color-border)] pt-3 text-sm">
                        <summary className="cursor-pointer font-medium text-[var(--color-fg-mid)]">
                          {isSponsor
                            ? `候选证据（${visibleEvidence.length}）`
                            : `我提交的候选证据（${visibleEvidence.length}）`}
                        </summary>
                        <div className="mt-3 space-y-2">
                          {visibleEvidence.length === 0 ? (
                            <p className="text-xs text-[var(--color-fg-dim)]">暂无候选证据提交。</p>
                          ) : (
                            visibleEvidence.map((item) => (
                              <div
                                key={item.id}
                                className="border border-[var(--color-border)] p-2.5 text-xs"
                              >
                                <p>
                                  {item.submitterPlayerUserId ? (
                                    <PlayerProfileLink userId={item.submitterPlayerUserId}>
                                      {item.submitterName}
                                    </PlayerProfileLink>
                                  ) : (
                                    item.submitterName
                                  )}
                                  {item.candidateName ? (
                                    <>
                                      {" "}
                                      · 候选人：
                                      {item.candidatePlayerUserId ? (
                                        <PlayerProfileLink userId={item.candidatePlayerUserId}>
                                          {item.candidateName}
                                        </PlayerProfileLink>
                                      ) : (
                                        item.candidateName
                                      )}
                                    </>
                                  ) : (
                                    ""
                                  )}
                                  {item.matchLabel ? ` · ${item.matchLabel}` : ""}
                                </p>
                                <p className="mt-1 whitespace-pre-wrap">{item.explanation}</p>
                                {item.videoUrl && isHttpUrl(item.videoUrl) && (
                                  <a
                                    href={item.videoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-1 inline-block text-[var(--color-accent)] hover:underline"
                                  >
                                    证据视频 ↗
                                  </a>
                                )}
                                <p className="mt-1 text-[var(--color-fg-dim)]">{item.createdAt}</p>
                                {isSponsor && award.status === "approved" ? (
                                  <CommunityAwardEvidenceReview
                                    key={`${item.id}-${award.resultVersion}`}
                                    award={award}
                                    item={item}
                                  />
                                ) : (
                                  <div className="mt-2 space-y-1 text-[var(--color-fg-mid)]">
                                    <p>
                                      {EVIDENCE_STATUS[item.verificationStatus]}
                                      {item.verifiedByName ? ` · ${item.verifiedByName}` : ""}
                                      {item.verifiedAt ? ` · ${item.verifiedAt}` : ""}
                                    </p>
                                    {item.verificationNote && (
                                      <p>核验备注：{item.verificationNote}</p>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </details>
                    )}
                  </Panel>
                );
              })}
            </div>
          </section>
        );
      })}
      {awards.length === 0 && (
        <Panel>
          <p className="text-sm text-[var(--color-fg-mid)]">
            {hasEnded ? "本届暂无社区奖记录。" : "社区奖公布后会在这里展示。"}
          </p>
        </Panel>
      )}
      {own.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">我的提交</h2>
          <CommunityAwardsBoard {...shared} awards={own} allowSubmission={false} />
        </section>
      )}
    </div>
  );
}
