"use client";

import { updateMatchCompletedAt } from "@/actions/matches";
import { MatchDateEditor } from "./MatchDateEditor";

export function CompletedAtInput({
  matchId,
  initialValue,
}: {
  matchId: string;
  initialValue: string | null;
}) {
  return (
    <MatchDateEditor
      key={matchId}
      label="实际完成时间"
      initialValue={initialValue}
      update={({ value }) => updateMatchCompletedAt(matchId, value)}
    />
  );
}
