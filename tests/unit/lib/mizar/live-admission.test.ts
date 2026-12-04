import { beforeEach, expect, it, vi } from "vitest";
import { ingestMizarLive } from "@/lib/mizar/live";
import snapshot from "../../../fixtures/contracts/mizar-live-snapshot-v1.radar.json";

const transaction = vi.hoisted(() => vi.fn());
vi.mock("@/db/client", () => ({ db: { transaction } }));
vi.mock("@/lib/observability/server", () => ({
  recordLiveIngestOutcome: vi.fn(),
  recordLiveIngestStage: vi.fn(),
}));

function ingest(matchId: string, ageMs = 0) {
  return ingestMizarLive("test-credential", {
    ...snapshot,
    matchId,
    cursor: { ...snapshot.cursor, liveSessionId: "live-session" },
  }, 1, performance.now() - ageMs);
}

beforeEach(() => transaction.mockReset());

it("drops an expired frame before requesting a connection", async () => {
  await expect(ingest("match-1", 501)).resolves.toEqual({ accepted: false, reason: "frame_expired" });
  expect(transaction).not.toHaveBeenCalled();
});

it("admits only one frame per match and four transactions total, releasing slots even after errors", async () => {
  const held = Promise.withResolvers<{ accepted: boolean }>();
  const failed = Promise.withResolvers<{ accepted: boolean }>();
  transaction.mockReturnValueOnce(failed.promise).mockReturnValue(held.promise);
  const first = ingest("match-1");
  await expect(ingest("match-1")).resolves.toEqual({ accepted: false, reason: "contended" });
  const others = ["match-2", "match-3", "match-4"].map((id) => ingest(id));
  await expect(ingest("match-5")).resolves.toEqual({ accepted: false, reason: "contended" });
  expect(transaction).toHaveBeenCalledTimes(4);

  failed.reject(new Error("connection unavailable"));
  await expect(first).rejects.toThrow("connection unavailable");
  transaction.mockResolvedValueOnce({ accepted: true });
  await expect(ingest("match-1")).resolves.toEqual({ accepted: true });
  expect(transaction).toHaveBeenCalledTimes(5);

  held.resolve({ accepted: true });
  await Promise.all(others);
  await expect(ingest("match-5")).resolves.toEqual({ accepted: true });
});
