import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  reads: 0,
  authorization: undefined as
    | { userId: string; email: string; role: "user" | "super_admin"; seasonIds: string[] }
    | undefined,
}));

// A call reads the public season first and only then looks up a draft.
vi.mock("@/db/client", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => {
            mocks.reads += 1;
            return mocks.reads === 1
              ? mocks.rows.filter((season) => season.status !== "draft")
              : mocks.rows.filter((season) => season.status === "draft");
          },
        }),
      }),
    }),
  },
}));
vi.mock("@/lib/auth/session", () => ({
  getCurrentUserAuthorization: async () => mocks.authorization,
}));

import { getPublicOrAuthorizedDraftSeason } from "@/lib/data/public-seasons";

const seasonId = "11111111-1111-4111-8111-111111111111";

function row(status: string) {
  return { id: seasonId, slug: "stage-season", name: "Stage", status };
}

async function admit() {
  mocks.reads = 0;
  return getPublicOrAuthorizedDraftSeason("stage-season");
}

beforeEach(() => {
  mocks.rows = [];
  mocks.reads = 0;
  mocks.authorization = undefined;
});

it("reads the committed stage from PostgreSQL on every admission call", async () => {
  mocks.rows = [row("registration")];
  expect(await admit()).toMatchObject({
    status: "registration",
  });
  mocks.rows = [row("playing")];
  expect(await admit()).toMatchObject({
    status: "playing",
  });
});

it("returns a draft only to the authorization owner that approves it", async () => {
  mocks.rows = [row("draft")];
  expect(await admit()).toBeNull();

  mocks.authorization = {
    userId: "actor",
    email: "actor@local.test",
    role: "user",
    seasonIds: [],
  };
  expect(await admit()).toBeNull();

  mocks.authorization = { ...mocks.authorization, seasonIds: [seasonId] };
  expect(await admit()).toMatchObject({
    status: "draft",
  });

  mocks.authorization = { ...mocks.authorization, role: "super_admin", seasonIds: [] };
  expect(await admit()).toMatchObject({
    status: "draft",
  });
});

it("keeps stage admission out of the cached presentation reader", () => {
  const source = readFileSync("src/lib/data/public-seasons.ts", "utf8");
  const body = source.slice(
    source.indexOf("export async function getPublicOrAuthorizedDraftSeason"),
    source.indexOf("\n}", source.indexOf("export async function getPublicOrAuthorizedDraftSeason")),
  );
  expect(body).not.toContain("getPublicSeasonBySlug(");
});
