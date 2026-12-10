import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  season: vi.fn(),
}));

vi.mock("@/db/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/db/client")>()),
  db: { select: mocks.select, query: {} },
}));
vi.mock("next/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/cache")>()),
  io: async () => {},
}));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/data/public-seasons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/public-seasons")>()),
  getPublicOrAuthorizedDraftSeason: mocks.season,
}));

const { default: MatchDetailPage, generateMetadata } =
  await import("@/app/[seasonSlug]/matches/[matchId]/page");

type MatchDetailProps = Parameters<typeof MatchDetailPage>[0];

function props(matchId: string): MatchDetailProps {
  return {
    params: Promise.resolve({ seasonSlug: "nju-major", matchId }),
    searchParams: Promise.resolve({}),
  };
}

/** The default export only wraps the async shell in Suspense; render the shell itself. */
function renderMatchDetail(matchId: string) {
  const element = MatchDetailPage(props(matchId)) as ReactElement<{
    children: ReactElement<Record<string, unknown>>;
  }>;
  const shell = element.props.children;
  return (shell.type as (shellProps: unknown) => Promise<unknown>)(shell.props);
}

const malformedIds = [
  "null",
  "undefined",
  "abc",
  "1",
  "123e4567-e89b-12d3-a456-42661417400",
  "123e4567e89b12d3a456426614174000",
  "123e4567-e89b-12d3-a456-426614174000-extra",
  "abc\u0000def",
  "x".repeat(512),
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.season.mockResolvedValue({ id: "9f0f2b2a-2f4a-4c1e-9a4a-2f8f1f0a1b2c" });
  const chain = {
    from: () => chain,
    where: () => chain,
    limit: async () => [],
  };
  mocks.select.mockReturnValue(chain);
});

it.each(malformedIds)("returns 404 without querying the database for %j", async (matchId) => {
  await expect(generateMetadata(props(matchId))).resolves.toBeDefined();
  await expect(renderMatchDetail(matchId)).rejects.toThrow("NEXT_NOT_FOUND");
  expect(mocks.select).not.toHaveBeenCalled();
});

it("still queries the database for a well-formed but unknown match id", async () => {
  const matchId = "123e4567-e89b-12d3-a456-426614174000";
  await expect(generateMetadata(props(matchId))).resolves.toBeDefined();
  await expect(renderMatchDetail(matchId)).rejects.toThrow("NEXT_NOT_FOUND");
  expect(mocks.select).toHaveBeenCalledTimes(2);
});
