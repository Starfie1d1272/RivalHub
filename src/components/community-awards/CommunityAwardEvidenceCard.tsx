"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { verifyCommunityAwardEvidence as telemetry_verifyCommunityAwardEvidence } from "@/actions/community-awards";
import { PlayerProfileLink } from "@/components/players/PlayerProfileLink";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { isHttpUrl } from "@/lib/external-url";
import { observeAction } from "@/lib/telemetry/client";
import type { CommunityAwardModel } from "@/lib/community-awards/data";

const verifyCommunityAwardEvidence = observeAction(
  "community-awards.verifyCommunityAwardEvidence",
  telemetry_verifyCommunityAwardEvidence,
);

const EVIDENCE_STATUS = {
  pending: "待核验",
  eligible: "符合条件",
  ineligible: "不符合条件",
} as const;

type EvidenceItem = NonNullable<CommunityAwardModel["evidence"]>[number];

export function CommunityAwardEvidenceReview({
  award,
  item,
}: {
  award: CommunityAwardModel;
  item: EvidenceItem;
}) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const submit = (status: "eligible" | "ineligible") =>
    start(async () => {
      const result = await verifyCommunityAwardEvidence({
        awardId: award.id,
        evidenceId: item.id,
        status,
        note,
        expectedVersion: award.resultVersion,
      });
      if (result.success) toast.success("候选核验已保存。");
      else toast.error(result.error?.message ?? "核验失败。");
    });
  return (
    <div className="mt-2 grid gap-2">
      <p>
        {EVIDENCE_STATUS[item.verificationStatus]}
        {item.verifiedByName ? ` · ${item.verifiedByName}` : ""}
        {item.verifiedAt ? ` · ${item.verifiedAt}` : ""}
      </p>
      {item.verificationNote && <p>核验备注：{item.verificationNote}</p>}
      <Textarea
        aria-label="候选核验或更正理由"
        placeholder="候选核验或更正理由"
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={pending || !note.trim()} onClick={() => submit("eligible")}>
          符合条件
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || !note.trim()}
          onClick={() => submit("ineligible")}
        >
          不符合条件
        </Button>
      </div>
    </div>
  );
}

export function CommunityAwardEvidenceCard({
  award,
  item,
  canReview,
}: {
  award: CommunityAwardModel;
  item: EvidenceItem;
  canReview: boolean;
}) {
  return (
    <div className="border border-[var(--color-border)] p-2.5 text-xs">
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
      {canReview ? (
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
          {item.verificationNote && <p>核验备注：{item.verificationNote}</p>}
        </div>
      )}
    </div>
  );
}
