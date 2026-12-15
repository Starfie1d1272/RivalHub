import {
  computePrism,
  mergePrismFacts,
  type Axis,
  type PrismFacts,
  type PrismResult,
  type Reference,
} from "@rivalhub/prism";

export type PlayerAttributeKey = Axis;
export type PlayerAttributeProfile = Record<Reference, PrismResult>;
export type PlayerAttributeProjection = {
  key: Axis;
  score: number | null;
  status: "qualified" | "limited" | "no-data";
};

export function playerPrismFacts(
  rows: readonly {
    facts: { prism?: Record<string, PrismFacts> };
    identityBindings: readonly { userId: string; entryId: string }[];
  }[],
  playerId: string,
  entryId?: string,
) {
  const records: PrismFacts[] = [];
  for (const row of rows) {
    if (
      !row.identityBindings.some(
        (binding) => binding.userId === playerId && (!entryId || binding.entryId === entryId),
      )
    )
      continue;
    const facts = row.facts.prism?.[playerId];
    if (!facts) return null;
    records.push(facts);
  }
  return records.length ? mergePrismFacts(records) : null;
}

export function playerProfiles(facts: PrismFacts): PlayerAttributeProfile {
  return { NJU: computePrism(facts, "NJU"), PRO: computePrism(facts, "PRO") };
}

export function playerScores(
  facts: PrismFacts | null,
  reference: Reference = "NJU",
): PlayerAttributeProjection[] {
  if (!facts) return [];
  const { scores, smallSample } = computePrism(facts, reference);
  return (Object.keys(scores) as Axis[]).map((key) => {
    const value = scores[key];
    return {
      key,
      score: value === null ? null : Math.round(value),
      status: value === null ? "no-data" : smallSample ? "limited" : "qualified",
    };
  });
}
