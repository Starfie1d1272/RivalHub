import { io } from "next/cache";
import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageLayout } from "@/components/rivalhub";
import { db } from "@/db/client";
import { getPublicOrAuthorizedDraftSeason } from "@/lib/data/public-seasons";
import { getUserSession } from "@/lib/auth/session";
import { readBetBoardStages } from "@/lib/bet/board-stages";
import { readUnifiedBetSnapshot, projectUnifiedBetBoard } from "@/lib/bet/board-read";
import { z } from "zod";
import { UnifiedBetBoard } from "@/components/bet/UnifiedBetBoard";
import { freeRankingModel } from "@/components/bet/free-prediction-presentation";
import { readBetRelief } from "@/lib/bet/relief-data";
import { readFreeRankingSnapshot, projectFreeRankings } from "@/lib/bet/free-ranking";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ seasonSlug: string }>;
}): Promise<Metadata> {
  const { seasonSlug } = await params;
  return {
    alternates: { canonical: `/${encodeURIComponent(seasonSlug)}/bet` },
  };
}

export default function BetPage(props: {
  params: Promise<{ seasonSlug: string }>;
  searchParams: Promise<{
    view?: string;
    match?: string;
    market?: string;
    option?: string;
    prediction?: string;
    choice?: string;
    page?: string;
    cursor?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <PageLayout variant="wide">
          <p role="status">正在加载 BET…</p>
        </PageLayout>
      }
    >
      <BetContent {...props} />
    </Suspense>
  );
}
async function BetContent({
  params,
  searchParams,
}: {
  params: Promise<{ seasonSlug: string }>;
  searchParams: Promise<{
    view?: string;
    match?: string;
    market?: string;
    option?: string;
    prediction?: string;
    choice?: string;
    page?: string;
    cursor?: string;
  }>;
}) {
  await io();
  const { seasonSlug } = await params;
  const season = await getPublicOrAuthorizedDraftSeason(seasonSlug);
  if (!season || season.competitionTemplate !== "major") notFound();
  const user = await getUserSession();
  const query = await searchParams;
  const view = ["open", "mine", "settled", "event", "leaderboard", "records"].includes(
    query.view ?? "",
  )
    ? query.view!
    : "open";
  const matchId = query.match ? z.guid().safeParse(query.match) : null;
  if (matchId && !matchId.success) notFound();
  const recordsPage = /^\d{1,6}$/.test(query.page ?? "") ? Number(query.page) : 0;
  const scope = { view, matchId: matchId?.data, recordsPage, recordsCursor: query.cursor };
  const data = await readBetBoardStages(season, scope, async (publicStats) =>
    db.transaction(
      async (tx) => {
        const rankings =
          query.view === "leaderboard" ? await readFreeRankingSnapshot(tx, season.id) : undefined;
        const board = await readUnifiedBetSnapshot(
          tx,
          season.id,
          user?.userId ?? null,
          scope,
          publicStats,
          rankings
            ? {
                facts: rankings.facts,
                financialPopulation: rankings.finances.financialPopulation,
              }
            : undefined,
        );
        const relief = await readBetRelief(tx, season.id, user?.userId ?? null);
        return { board, rankings, relief };
      },
      { accessMode: "read only", isolationLevel: "repeatable read" },
    ),
  );
  const { board, rankings } = await (async () => {
    const board = projectUnifiedBetBoard(data.board);
    const rankingData = data.rankings ? projectFreeRankings(data.rankings) : undefined;
    const rankings = rankingData
      ? {
          profit: freeRankingModel(rankingData.profit),
          hits: freeRankingModel(rankingData.hits),
          accuracy: freeRankingModel(rankingData.accuracy),
        }
      : undefined;
    return { board, rankings };
  })();
  return (
    <PageLayout variant={query.match ? "standard" : "wide"}>
      <UnifiedBetBoard
        initial={board.bet}
        freeMatches={board.free.matches}
        reliefModel={data.relief}
        rankings={rankings}
        slug={seasonSlug}
        signedIn={!!user}
        view={view}
        recordsPage={recordsPage}
        matchFilter={query.match ?? null}
        returnSelection={{
          market: query.market,
          option: query.option,
          prediction: query.prediction,
          choice: query.choice,
        }}
      />
    </PageLayout>
  );
}
