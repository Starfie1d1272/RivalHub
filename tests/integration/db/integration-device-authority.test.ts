import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { POST as pollDakRoute } from "@/app/api/integrations/dak/pairing/poll/route";
import { DELETE as revokeDakRoute } from "@/app/api/integrations/dak/pairings/[pairingId]/route";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { revokeUserAdminRole } from "@/actions/admin";
import type { DB } from "@/db/client";
import * as schema from "@/db/schema";
import type { CurrentUserAuthorization } from "@/lib/auth/session";
import {
  authenticateDakRequest,
  authorizeDakPairing,
  pollDakPairing,
  requireCurrentDakPairingInTx,
  startDakPairing,
} from "@/lib/demo-integration/pairing";
import {
  authenticateMizar,
  authorizeMizarPairing,
  pollMizarPairing,
  startMizarPairing,
} from "@/lib/mizar/installation";
import { createLocalPool } from "./harness/database";

const mocks = vi.hoisted(() => ({ db: null as DB | null, superAdmin: vi.fn() }));
vi.mock("@/db/client", () => ({
  get db() {
    return mocks.db;
  },
}));
vi.mock("@/lib/auth/session", async (original) => ({
  ...(await original<typeof import("@/lib/auth/session")>()),
  requireSuperAdmin: mocks.superAdmin,
}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
  revalidateTag: vi.fn(),
}));

const origin = "https://fixture.example";
let pool: ReturnType<typeof createLocalPool>;
let database: DB;

beforeEach(() => {
  pool = createLocalPool();
  database = drizzle(pool, { schema });
  mocks.db = database;
  vi.stubEnv("ADMIN_SESSION_SECRET", "a".repeat(32));
});
afterEach(async () => {
  vi.unstubAllEnvs();
  mocks.db = null;
  await pool.end();
});

async function addAdmin(): Promise<CurrentUserAuthorization> {
  const userId = randomUUID();
  const email = `${userId}@local.test`;
  await database.insert(schema.users).values({ id: userId, email, role: "super_admin" });
  return { userId, email, role: "super_admin", seasonIds: [] };
}

async function addSeason() {
  const id = randomUUID();
  await database.insert(schema.seasons).values({ id, slug: id, name: "Pairing", kind: "custom" });
  return id;
}

function dakRequest(token: string) {
  return new Request(origin, { headers: { authorization: `Bearer ${token}` } });
}

it("revokes the original wildcard DAK token with its admin while the event-owned Mizar device remains authorized", async () => {
  const [owner, operator, seasonId] = await Promise.all([addAdmin(), addAdmin(), addSeason()]);
  mocks.superAdmin.mockResolvedValue(owner);
  const [dak, mizar] = await Promise.all([startDakPairing(origin), startMizarPairing(origin)]);
  await authorizeDakPairing(dak.pairingId, operator);
  await authorizeMizarPairing(mizar.pairingId, seasonId, operator);
  const [dakPoll, mizarPoll] = await Promise.all([
    pollDakPairing(dak.pairingId, dak.pollToken),
    pollMizarPairing(mizar.pairingId, mizar.pollToken),
  ]);
  if (dakPoll.status !== "authorized" || mizarPoll.status !== "authorized")
    throw new Error("Pairing setup failed");
  const request = dakRequest(dakPoll.accessToken);
  const { pairing } = await authenticateDakRequest(request, "event:read");
  expect(pairing.seasonIds).toEqual(["*"]);

  expect(await revokeUserAdminRole(operator.userId)).toMatchObject({ success: true });
  await expect(authenticateDakRequest(request, "event:read")).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
  await expect(
    database.transaction((tx) => requireCurrentDakPairingInTx(tx, pairing.id)),
  ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  expect(await authenticateMizar(`Bearer ${mizarPoll.credential}`)).toMatchObject({
    competitionId: seasonId,
  });
});

it("returns the active device ID only to opted-in authorized pollers and permits same-device revocation", async () => {
  const owner = await addAdmin();
  const intent = await startDakPairing(origin);
  const another = await startDakPairing(origin);
  const expired = await startDakPairing(origin);
  await database
    .update(schema.dakPairingIntents)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(schema.dakPairingIntents.id, expired.pairingId));
  function poll(target = intent, optIn = true, token = target.pollToken) {
    return pollDakRoute(
      new Request(
        `${origin}/api/integrations/dak/pairing/poll${optIn ? "?activePairingId=1" : ""}`,
        {
          method: "POST",
          body: JSON.stringify({ pairingId: target.pairingId, pollToken: token }),
        },
      ),
    );
  }
  expect(await (await poll()).json()).toEqual({ status: "pending", expiresAt: intent.expiresAt });
  const expiredReply = await (await poll(expired)).json();
  expect(expiredReply).toEqual({ status: "expired", expiresAt: expect.any(String) });
  await authorizeDakPairing(intent.pairingId, owner);
  await authorizeDakPairing(another.pairingId, owner);
  const wrongProof = await poll(intent, true, another.pollToken);
  expect(wrongProof.status).toBe(401);
  const legacy = await (await poll(intent, false)).json();
  expect(legacy).toEqual({
    status: "authorized",
    expiresAt: intent.expiresAt,
    accessToken: expect.any(String),
  });
  const optedIn = await (await poll()).json();
  const { pairing } = await authenticateDakRequest(dakRequest(legacy.accessToken), "event:read");
  expect(pairing.id).not.toBe(intent.pairingId);
  expect(optedIn).toEqual({ ...legacy, activePairingId: pairing.id });
  expect(await (await poll()).json()).toEqual(optedIn);

  const otherPairing = await (await poll(another)).json();
  function revoke(id: string) {
    return revokeDakRoute(
      new Request(`${origin}/api/integrations/dak/pairings/${id}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${legacy.accessToken}` },
      }),
      { params: Promise.resolve({ pairingId: id }) },
    );
  }
  expect((await revoke(intent.pairingId)).status).toBe(403);
  expect((await revoke(otherPairing.activePairingId)).status).toBe(403);
  expect(await (await revoke(optedIn.activePairingId)).json()).toEqual({ revoked: true });
  expect((await poll()).status).toBe(403);
  expect(await (await poll(another)).json()).toEqual(otherPairing);
  await expect(
    authenticateDakRequest(dakRequest(legacy.accessToken), "event:read"),
  ).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
});
