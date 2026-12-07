import type { PublicMatchContext } from "@/lib/matches/public-context";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MatchCard } from "@/components/matches/MatchCard";
import { isMatchFormat, isMatchStatus } from "@/types/match";

interface MatchRow {
  id: string;
  entryRound?: string | null;
  entryAId: string;
  entryBId: string;
  displayScore?: import("@/lib/matches/display-score").DisplayScore;
  scoreA: number | null;
  scoreB: number | null;
  format: string;
  status: string;
  scheduledAt: Date | null;
  completedAt: Date | null;
  isForfeit: boolean;
}

interface MatchTabsSectionProps {
  activeMatches: MatchRow[];
  liveContexts?: Map<string, PublicMatchContext>;
  doneMatches: MatchRow[];
  stageLabel: string;
  seasonSlug: string;
  teamMap: Map<string, string>;
  /** 队伍名未找到时的 fallback 文案，默认"未知队伍" */
  unknownTeamName?: string;
  highlightTeamId?: string;
  isHistorical?: boolean;
}

export function MatchTabsSection({
  activeMatches,
  liveContexts,
  doneMatches,
  stageLabel,
  seasonSlug,
  teamMap,
  unknownTeamName = "未知队伍",
  highlightTeamId,
  isHistorical = false,
}: MatchTabsSectionProps) {
  return (
    <Tabs
      defaultValue={isHistorical || activeMatches.length === 0 ? "done" : "active"}
      className="w-full"
    >
      <TabsList className="bg-[var(--color-panel)] border border-[var(--color-border)] p-1">
        <TabsTrigger
          value="active"
          className="text-xs data-[state=active]:bg-[var(--color-accent)] data-[state=active]:text-[var(--color-accent-fg)]"
        >
          当前赛程
        </TabsTrigger>
        <TabsTrigger
          value="done"
          className="text-xs data-[state=active]:bg-[var(--color-accent)] data-[state=active]:text-[var(--color-accent-fg)]"
        >
          已结束
        </TabsTrigger>
      </TabsList>
      <TabsContent value="active" className="mt-4">
        {activeMatches.length > 0 ? (
          <div className="border border-[var(--color-border)] rounded overflow-hidden">
            {activeMatches.map((m) => (
              <MatchCard
                key={m.id}
                matchId={m.id}
                entryAId={m.entryAId}
                entryBId={m.entryBId}
                liveContext={liveContexts?.get(m.id)}
                highlighted={Boolean(
                  highlightTeamId && [m.entryAId, m.entryBId].includes(highlightTeamId),
                )}
                seasonSlug={seasonSlug}
                teamAName={teamMap.get(m.entryAId) ?? unknownTeamName}
                teamBName={teamMap.get(m.entryBId) ?? unknownTeamName}
                displayScore={m.displayScore}
                scoreA={m.scoreA}
                scoreB={m.scoreB}
                stageLabel={roundLabel(m.entryRound) ?? stageLabel}
                format={isMatchFormat(m.format) ? m.format : "bo1"}
                status={isMatchStatus(m.status) ? m.status : "scheduled"}
                scheduledAt={m.scheduledAt}
                isForfeit={m.isForfeit}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-[var(--color-fg-mid)] text-sm">暂无未结束比赛</div>
        )}
      </TabsContent>
      <TabsContent value="done" className="mt-4">
        {doneMatches.length > 0 ? (
          <div className="border border-[var(--color-border)] rounded overflow-hidden">
            {doneMatches.map((m) => (
              <MatchCard
                key={m.id}
                matchId={m.id}
                entryAId={m.entryAId}
                entryBId={m.entryBId}
                liveContext={liveContexts?.get(m.id)}
                highlighted={Boolean(
                  highlightTeamId && [m.entryAId, m.entryBId].includes(highlightTeamId),
                )}
                seasonSlug={seasonSlug}
                teamAName={teamMap.get(m.entryAId) ?? unknownTeamName}
                teamBName={teamMap.get(m.entryBId) ?? unknownTeamName}
                displayScore={m.displayScore}
                scoreA={m.scoreA}
                scoreB={m.scoreB}
                stageLabel={roundLabel(m.entryRound) ?? stageLabel}
                format={isMatchFormat(m.format) ? m.format : "bo1"}
                status={isMatchStatus(m.status) ? m.status : "scheduled"}
                scheduledAt={m.scheduledAt}
                completedAt={m.completedAt}
                isForfeit={m.isForfeit}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-[var(--color-fg-mid)] text-sm">暂无已结束比赛</div>
        )}
      </TabsContent>
    </Tabs>
  );
}

function roundLabel(round: string | null | undefined): string | null {
  switch (round) {
    case "quarterfinal":
      return "八强";
    case "semifinal":
      return "半决赛";
    case "third_place":
      return "季军赛";
    case "final":
      return "决赛";
    default:
      return null;
  }
}
