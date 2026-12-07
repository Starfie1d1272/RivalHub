import { z } from "zod";
import { generateMajorPlayoffNextRound, type MajorPlayoffMatchFact } from "@/lib/major/playoff";
import type { Pick, PredictionRules, PublicStage } from "./types";
export const rulesSchema = z
  .object({
    perfect: z.number().int().min(0).max(2),
    advance: z.number().int().min(1).max(6),
    eliminated: z.number().int().min(0).max(2),
    swissTarget: z.number().int().min(1).max(12),
    silver: z.number().int().min(1).max(10),
    gold: z.number().int().min(1).max(10),
    diamond: z.number().int().min(1).max(10),
    initialPoints: z.number().int().min(1).max(100000),
    stagePoints: z.number().int().min(0).max(100000),
    participationPoints: z.number().int().min(0).max(10000),
    cutoffMinutes: z.number().int().min(0).max(1440),
  })
  .refine(
    (r) =>
      r.perfect + r.advance <= 8 &&
      r.swissTarget <= r.perfect + r.advance + r.eliminated &&
      r.silver < r.gold &&
      r.gold < r.diamond,
    "槽位数量或挑战门槛不合法",
  );
export const DEFAULT_RULES: PredictionRules = {
  perfect: 2,
  advance: 6,
  eliminated: 2,
  swissTarget: 5,
  silver: 5,
  gold: 7,
  diamond: 10,
  initialPoints: 1000,
  stagePoints: 300,
  participationPoints: 0,
  cutoffMinutes: 5,
};
export function stageChallengeCount(type: PublicStage["type"]): number {
  return type === "swiss" ? 1 : 3;
}
export function predictionChallengeCapacity(stages: readonly PublicStage[]): number {
  return stages.reduce((total, stage) => total + 1 + stageChallengeCount(stage.type), 0);
}
export function effectivePredictionMarketDeadline(input: {
  marketDeadline: Date;
  scheduledAt: Date | null;
  cutoffMinutes: number;
}): Date {
  if (!input.scheduledAt) return input.marketDeadline;
  const scheduledCutoff = new Date(input.scheduledAt.getTime() - input.cutoffMinutes * 60_000);
  return scheduledCutoff < input.marketDeadline ? scheduledCutoff : input.marketDeadline;
}
export function defaultPredictionRules(stages: readonly PublicStage[]): PredictionRules {
  const maximum = predictionChallengeCapacity(stages);
  return {
    ...DEFAULT_RULES,
    silver: maximum === 8 ? 2 : Math.ceil(maximum / 2),
    gold: maximum === 8 ? 5 : Math.ceil(maximum * 0.7),
    diamond: maximum,
  };
}
export const pickSchema = z.union([
  z.object({
    perfect: z.array(z.union([z.guid(), z.literal("")])).max(2),
    advance: z.array(z.union([z.guid(), z.literal("")])).max(8),
    eliminated: z.array(z.union([z.guid(), z.literal("")])).max(2),
  }),
  z.object({ bracket: z.array(z.string().max(36)).max(7) }),
]);
export function validatePick(
  pick: Pick,
  entrants: readonly { teamId: string; seed: number }[],
  kind: "swiss" | "single_elim",
  rules: PredictionRules,
): void {
  if (kind === "swiss") {
    if (
      !("perfect" in pick) ||
      pick.perfect.length !== rules.perfect ||
      pick.advance.length !== rules.advance ||
      pick.eliminated.length !== rules.eliminated
    )
      throw new Error("请填满全部槽位");
    const ids = [...pick.perfect, ...pick.advance, ...pick.eliminated];
    if (
      new Set(ids).size !== ids.length ||
      ids.some((id) => !entrants.some((e) => e.teamId === id))
    )
      throw new Error("队伍重复或不属于本阶段官方名单");
    return;
  }
  if (!("bracket" in pick) || pick.bracket.length !== 7)
    throw new Error("请填写全部七个淘汰赛胜者");
  const facts: MajorPlayoffMatchFact[] = [];
  for (let i = 0; i < 7;) {
    const pairs = generateMajorPlayoffNextRound({
      entrants: entrants.map((e) => ({
        teamId: e.teamId,
        playoffSeed: e.seed,
      })),
      matches: facts,
    });
    for (const p of pairs) {
      const winnerId = pick.bracket[i++]!;
      if (![p.higherSeedTeamId, p.lowerSeedTeamId].includes(winnerId))
        throw new Error("下游胜者必须来自自己的上游选择");
      facts.push({
        matchId: `${p.round}:${p.slot}`,
        round: p.round,
        slot: p.slot,
        entryAId: p.higherSeedTeamId,
        entryBId: p.lowerSeedTeamId,
        winnerId,
      });
    }
  }
}
export const PLAYOFF_BRACKET_KEYS = [
  "qf-1",
  "qf-2",
  "qf-3",
  "qf-4",
  "sf-1",
  "sf-2",
  "final-1",
] as const;

export function acceptedPlayoffBracket(input: {
  matches: readonly { key: string; winner: string | null; source?: string }[];
  quarterfinalAccepted: boolean;
  semifinalAccepted: boolean;
  finalAccepted: boolean;
}): { bracket: string[] } | null {
  const byKey = new Map(input.matches.map((m) => [m.key, m]));
  const winners = (keys: readonly string[]) => {
    const ids = keys.map((key) => {
      const m = byKey.get(key);
      return m && m.source !== "preview" ? m.winner : null;
    });
    return ids.every((id): id is string => !!id) ? ids : null;
  };
  if (!input.quarterfinalAccepted) return null;
  const qf = winners(PLAYOFF_BRACKET_KEYS.slice(0, 4));
  if (!qf) return null;
  if (!input.semifinalAccepted) return { bracket: qf };
  const sf = winners(PLAYOFF_BRACKET_KEYS.slice(4, 6));
  if (!sf) return { bracket: qf };
  if (!input.finalAccepted) return { bracket: [...qf, ...sf] };
  const grandFinal = winners(PLAYOFF_BRACKET_KEYS.slice(6, 7));
  return grandFinal ? { bracket: [...qf, ...sf, ...grandFinal] } : { bracket: [...qf, ...sf] };
}

export interface PickJudgementResult {
  hits: number;
  challenges: (boolean | null)[];
  roundHits?: (number | null)[];
}

export function judgePick(pick: Pick, actual: Pick): PickJudgementResult {
  if ("perfect" in pick && "perfect" in actual) {
    const hits = (Object.keys(pick) as (keyof typeof pick)[]).reduce(
      (n, k) => n + pick[k].filter((id) => actual[k].includes(id)).length,
      0,
    );
    return { hits, challenges: [] };
  }
  if ("bracket" in pick && "bracket" in actual) {
    // Each slot is judged independently; champion does not depend on the predicted opponent.
    const settled = (index: number) => Boolean(actual.bracket[index]);
    const hit = pick.bracket.map((id, i) => settled(i) && id === actual.bracket[i]);
    const qfSettled = [0, 1, 2, 3].every(settled);
    const sfSettled = [4, 5].every(settled);
    const finalSettled = settled(6);
    const qfHits = qfSettled ? hit.slice(0, 4).filter(Boolean).length : null;
    const sfHits = sfSettled ? hit.slice(4, 6).filter(Boolean).length : null;
    const finalHits = finalSettled ? (hit[6] ? 1 : 0) : null;
    return {
      hits: hit.filter(Boolean).length,
      challenges: [
        qfHits !== null ? qfHits >= 2 : null,
        sfHits !== null ? sfHits >= 1 : null,
        finalHits !== null ? finalHits >= 1 : null,
      ],
      roundHits: [qfHits, sfHits, finalHits],
    };
  }
  throw new Error("Pick kind mismatch");
}
export function coinLevel(
  submissionsCompleted: number,
  challenges: number,
  r: PredictionRules,
): string {
  return challenges >= r.diamond
    ? "钻石"
    : challenges >= r.gold
      ? "黄金"
      : challenges >= r.silver
        ? "白银"
        : submissionsCompleted > 0
          ? "青铜"
          : "未获得";
}
export { distributePool, type PoolPosition } from "@/lib/bet/pool";
