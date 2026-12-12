import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { withPublicPlayerLabels } from "@/lib/stats/public-player-labels";
import { seedFixture } from "./harness/mizar";

it("resolves player labels from PostgreSQL on every read", async () => {
  const f = await seedFixture();
  const userId = f.fixtureUserIds[0]!;
  const label = () => withPublicPlayerLabels((resolve) => resolve(userId, "fallback"));
  await db.update(users).set({ displayName: "改名之前" }).where(eq(users.id, userId));
  expect(await label()).toBe("改名之前");
  await db.update(users).set({ displayName: "改名之后" }).where(eq(users.id, userId));
  expect(await label()).toBe("改名之后");
});
