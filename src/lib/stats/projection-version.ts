import declaration from "./projection-contract.json";
import { readStatisticsProjectionContract } from "./projection-contract";

/** One active version; the stored column remains the algorithm-version and invalidation key. */
const contract = readStatisticsProjectionContract(declaration);
export const STATISTICS_PROJECTION_VERSION = contract.projectionVersion;
