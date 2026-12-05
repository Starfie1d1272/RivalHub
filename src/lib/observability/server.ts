import "server-only";

// This is the only public observability entrypoint for Next server code. The
// implementation modules remain Node-compatible because client-runtime.ts is
// also used by the repository's explicit PostgreSQL CLI entrypoints.
export { captureException, logEvent } from "./logger";
export { getRuntimeHealthSnapshot } from "./runtime-health";
export {
  recordLiveIngestOutcome,
  recordLiveIngestStage,
  recordLiveDropReason,
  flushLiveIngestOutcomes,
  type LiveDropReason,
  type LiveIngestOutcome,
} from "./live-outcomes";

export { recordMizarReliableRejection } from "./mizar-rejections";
