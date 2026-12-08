import { ContentReady } from "@/components/telemetry/ContentReady";
import { getPublicDraftSummary } from "@/lib/draft/data";
import { getPublicSeasonStagePresentation } from "@/lib/seasons/public-stage";
import Link from "next/link";
import { redirect } from "next/navigation";
import { shouldGuideToSetup } from "@/lib/setup/gate";
import { SeasonResults } from "@/components/season/SeasonResults";
import { getSeasonPersonalNextStep } from "@/lib/seasons/public-next-step";
import { SeasonNextStep } from "@/components/season/SeasonNextStep";
import { Suspense } from "react";
import { io } from "next/cache";
import { getPublicSeasonCatalog } from "@/lib/data/public-seasons";
import {
  buildHomeEyebrow,
  buildHomeNavEntries,
  buildSeasonPrimaryAction,
  selectHomeNavTiers,
  selectFeaturedSeason,
} from "@/lib/home/navigation";
import { getPublicHomeProjection } from "@/lib/home/read-model";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeNavigation } from "@/components/home/HomeNavigation";
import { HomeSeasonPanel } from "@/components/home/HomeSeasonPanel";
import { SeasonCardGrid } from "@/components/home/SeasonCardGrid";
import { EmptyState, PageLayout, Panel } from "@/components/rivalhub";
import type { PublicSeason } from "@/lib/data/public-seasons";

export default function HomePage() {
  return (
    <Suspense fallback={<HomeFallback />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  await io();
  // An instance that has not finished /setup guides visitors into the wizard.
  if (await shouldGuideToSetup()) redirect("/setup");
  const allSeasons = await getPublicSeasonCatalog();
  const featured = selectFeaturedSeason(allSeasons);

  if (!featured) {
    return (
      <PageLayout variant="wide">
        <Panel>
          <EmptyState title="赛事即将到来" sub="新赛事公布后会在这里展示。" />
        </Panel>
      </PageLayout>
    );
  }

  const eyebrow = buildHomeEyebrow(featured);
  const [stage, draftData, projection] = await Promise.all([
    getPublicSeasonStagePresentation(featured),
    featured.status === "drafting" && featured.hasDraft
      ? getPublicDraftSummary(featured.id)
      : Promise.resolve(null),
    getPublicHomeProjection(allSeasons),
  ]);
  const { tier1Entry, tier2Entries, tier3Entries } = selectHomeNavTiers(
    buildHomeNavEntries(featured),
    featured.status,
    buildSeasonPrimaryAction(featured),
  );
  const hasMatchActivity =
    !["finished", "archived"].includes(featured.status) && featured.hasOfficialMatches;
  const currentActivity = projection.results ? (
    <SeasonResults results={projection.results} slug={featured.slug} compact />
  ) : (
    <HomeSeasonPanel
      season={featured}
      maxPerPosition={projection.maxPerPosition}
      positionCountMap={new Map(Object.entries(projection.positionCounts))}
      topCandidatesWithNames={projection.topCandidatesWithNames}
      liveAndUpcomingMatches={projection.liveAndUpcomingMatches.map((match) => ({
        ...match,
        stageLabel: match.stage ? (stage.labels[match.stage] ?? null) : null,
      }))}
      teamCount={projection.teamCount}
      playerCount={projection.playerCount}
      draftData={draftData ?? undefined}
      showSummary={false}
    />
  );

  return (
    <PageLayout variant="wide" className="grid gap-7">
      <ContentReady module="public" phase="primary" />
      <HomeHero
        season={featured}
        eyebrow={eyebrow}
        primary={tier1Entry}
        stageLabel={stage.currentStageLabel}
        teamCount={projection.teamCount}
        playerCount={projection.playerCount}
        teamCountLabel={projection.teamCountLabel}
      />
      {hasMatchActivity ? (
        currentActivity
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0">{currentActivity}</div>
          <section className="flex flex-col justify-between gap-5 border-y border-[var(--color-border)] py-5">
            <div>
              <p className="font-mono text-[11px] tracking-widest text-[var(--color-accent)]">
                FIND YOUR TEAM
              </p>
              <h2 className="mt-3 text-2xl font-semibold">一起上场</h2>
              <p className="mt-2 text-sm text-[var(--color-fg-mid)]">找到队友，参加下一场比赛。</p>
            </div>
            <Link
              href="/teams/recruitment"
              className="inline-flex min-h-8 items-center text-sm hover:text-[var(--color-accent)]"
            >
              组队与招募 →
            </Link>
          </section>
        </div>
      )}
      <Suspense fallback={null}>
        <HomePersonalNextStep season={featured} />
      </Suspense>

      <HomeNavigation
        tier1Entry={tier1Entry}
        tier2Entries={tier2Entries}
        tier3Entries={tier3Entries}
      />
      <SeasonCardGrid
        markerNum={2}
        markerSub="MORE"
        title="其他赛事"
        seasons={projection.otherSeasons}
      />
      <SeasonCardGrid
        markerNum={projection.otherSeasons.length > 0 ? 3 : 2}
        markerSub="ARCHIVE"
        title="历届赛事"
        seasons={projection.archivedSeasons}
        compact
      />
    </PageLayout>
  );
}

async function HomePersonalNextStep({ season }: { season: PublicSeason }) {
  const task = await getSeasonPersonalNextStep(season);
  return <SeasonNextStep task={task} />;
}

function HomeFallback() {
  return (
    <PageLayout variant="wide">
      <Panel>
        <EmptyState title="正在加载赛事" sub="请稍候。" />
      </Panel>
    </PageLayout>
  );
}
