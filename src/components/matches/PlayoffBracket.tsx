import { MatchCard } from "@/components/matches/MatchCard";
import type { PlayoffStageReadModel } from "@/lib/matches/playoff-stage-read-model";
import { isMatchFormat, isMatchStatus } from "@/types/match";

export function PlayoffBracket({
  data,
  seasonSlug,
}: {
  data: PlayoffStageReadModel;
  seasonSlug: string;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-[var(--color-fg)]">对阵图</h2>
      <div className="grid gap-4 xl:grid-cols-4">
        {data.rounds.map((round) => (
          <div key={round.label} className="space-y-3 min-w-0">
            <h3 className="text-sm font-semibold text-[var(--color-fg-mid)]">{round.label}</h3>
            {round.slots.map((slot) => (
              <div
                key={slot.key}
                className="border border-[var(--color-border)] rounded overflow-hidden"
              >
                {slot.match ? (
                  <MatchCard
                    matchId={slot.match.id}
                    entryAId={slot.match.entryAId}
                    entryBId={slot.match.entryBId}
                    seasonSlug={seasonSlug}
                    teamAName={slot.teamAName}
                    teamBName={slot.teamBName}
                    scoreA={slot.match.scoreA}
                    scoreB={slot.match.scoreB}
                    displayScore={slot.match.displayScore}
                    stageLabel={round.label}
                    format={isMatchFormat(slot.match.format) ? slot.match.format : "bo3"}
                    status={isMatchStatus(slot.match.status) ? slot.match.status : "scheduled"}
                    scheduledAt={slot.match.scheduledAt}
                    completedAt={slot.match.completedAt}
                    isForfeit={slot.match.isForfeit}
                  />
                ) : (
                  <div className="p-4 text-sm text-[var(--color-fg-mid)]">
                    <div>
                      {slot.teamAName} vs {slot.teamBName}
                    </div>
                    <div className="mt-2">{slot.format.toUpperCase()} · 待定</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
