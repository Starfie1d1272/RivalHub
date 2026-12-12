/** Statistics owns the versioned facts written by its single active producer. */
export interface StatisticsProjectionContract {
  projectionVersion: string;
}

export function readStatisticsProjectionContract(value: unknown): StatisticsProjectionContract {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid statistics projection contract");
  const contract = value as Record<string, unknown>;
  if (
    Object.keys(contract).length !== 1 ||
    typeof contract.projectionVersion !== "string" ||
    !contract.projectionVersion.trim() ||
    contract.projectionVersion !== contract.projectionVersion.trim()
  )
    throw new Error("Invalid statistics projection contract");
  return { projectionVersion: contract.projectionVersion };
}
