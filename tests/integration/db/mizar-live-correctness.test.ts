import { expect, it } from "vitest";
import { GET } from "@/app/api/matches/[matchId]/live-viewer/route";
import { db } from "@/db/client";
import { ingestMizarLive } from "@/lib/mizar/live";
import { releaseMizarSource } from "@/lib/mizar/source";
import { transitionSeasonStatusInTx } from "@/lib/seasons/lifecycle";
import { seedFixture } from "./harness/mizar";
import { mizarSnapshot } from "./harness/mizar-snapshot";

function poll(matchId: string) {
  return GET(new Request(`http://local.test/api/matches/${matchId}/live-viewer`), {
    params: Promise.resolve({ matchId }),
  });
}

it("serves only the accepted frame and drops it immediately when its source is released", async () => {
  const f = await seedFixture();
  const input = mizarSnapshot(f, 3);
  expect(await ingestMizarLive(f.credentialHash, input, f.authorityRevision)).toEqual({
    accepted: true,
  });
  expect(await ingestMizarLive(f.credentialHash, mizarSnapshot(f, 2), f.authorityRevision)).toEqual(
    { accepted: false, reason: "delivery_dropped" },
  );
  const response = await poll(f.matchId);
  expect(response.headers.get("cache-control")).toBe("no-store, no-cache, must-revalidate");
  expect(await response.json()).toMatchObject({
    snapshot: { matchId: f.matchId, delivery: { sequence: 3 } },
  });
  await releaseMizarSource(f.installationId, f.seasonId, f, f.authorityRevision);
  expect((await poll(f.matchId)).status).toBe(204);
});

it("withdraws already published LIVE when a season finishes and blocks further uploads", async () => {
  const f = await seedFixture();
  expect(await ingestMizarLive(f.credentialHash, mizarSnapshot(f), f.authorityRevision)).toEqual({
    accepted: true,
  });
  await db.transaction((tx) =>
    transitionSeasonStatusInTx(tx, {
      seasonId: f.seasonId,
      from: "playing",
      to: "finished",
      action: "season.force_finish",
      actorId: f.installationId,
      failureMessage: "not playing",
    }),
  );
  expect((await poll(f.matchId)).status).toBe(204);
  expect(await ingestMizarLive(f.credentialHash, mizarSnapshot(f, 2), f.authorityRevision)).toEqual(
    { accepted: false, reason: "delivery_dropped" },
  );
});
