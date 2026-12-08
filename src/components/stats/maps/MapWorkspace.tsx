"use client";
import { ContentReady } from "@/components/telemetry/ContentReady";

import { STATS_METRICS } from "@/lib/stats/metrics";
import { TeamProfileLink } from "@/components/teams/TeamProfileLink";
import React from "react";

import { useState } from "react";
import { PlayerProfileLink } from "@/components/players/PlayerProfileLink";
import { MetricFamilyTabs } from "@/components/stats/MetricFamilyTabs";
import { MetricPanel, MetricValue } from "@/components/stats/MetricValue";
import { StatsMetricLabel } from "@/components/stats/StatsMetricHelp";
import { StatsDataTable, type StatsDataColumn } from "@/components/stats/StatsDataTable";
import type { TournamentMapDetail } from "@/lib/stats/tournament-query";
import { economyVsFullRows, type EconomyVsFullRow } from "@/lib/stats/tournament-aggregate";
import { mapLabel } from "@/lib/maps";
import { formatEconomyLabel } from "@/lib/stats/presentation";

type MapTab = "overview" | "teams" | "players" | "economy";
const tabs = [
  { key: "overview", label: "Overview" },
  { key: "teams", label: "Teams" },
  { key: "players", label: "Players" },
  { key: "economy", label: "Economy" },
] as const;

type TeamRow = TournamentMapDetail["analytics"]["teams"][number];
type EconomyRow = EconomyVsFullRow;

export function MapWorkspace({
  detail,
  seasonSlug,
  teamLinks,
}: {
  detail: TournamentMapDetail;
  seasonSlug: string;
  teamLinks?: Record<string, string>;
}) {
  const [tab, setTab] = useState<MapTab>("overview");
  const mapName = mapLabel(detail.map);
  const mapAnalytics = detail.analytics.maps.find((row) => row.mapName === detail.map);
  const performanceMap = detail.performance.maps.find((row) => row.mapName === detail.map);
  const bp = detail.selection[0];
  const playedMaps = detail.results.maps.find((row) => row.mapName === detail.map)?.played ?? 0;
  const roundCount = mapAnalytics?.roundCount ?? 0;
  const partialCoverage =
    detail.coverage.completedMaps > 0 &&
    detail.coverage.detailedMaps < detail.coverage.completedMaps;
  const performanceByTeam = new Map(
    detail.performance.teams.map((row) => [row.team.entityKey, row]),
  );
  const teamNames = new Map(detail.entries.map((row) => [row.id, row.name]));
  const playersWithTeam = detail.performance.players.map((row) => ({
    ...row,
    teamEntries: row.teamEntityKeys.map((key) => ({ id: key, name: teamNames.get(key) ?? key })),
  }));
  const teamColumns: StatsDataColumn<TeamRow>[] = [
    {
      key: "team",
      label: "Team",
      render: (row) => (
        <TeamProfileLink
          profileHref={
            teamLinks?.[row.team.entityKey] ?? `/${seasonSlug}/teams/${row.team.entityKey}`
          }
          className="font-medium hover:text-[var(--color-accent)]"
        >
          {row.team.displayName}
        </TeamProfileLink>
      ),
    },
    {
      key: "maps",
      label: "Maps",
      numeric: true,
      sortable: true,
      sortValue: (row) => row.mapCount,
      render: (row) => row.mapCount,
    },
    {
      key: "rounds",
      label: "Rounds",
      numeric: true,
      sortable: true,
      sortValue: (row) => row.rounds,
      render: (row) => row.rounds,
    },
    {
      key: "rw",
      label: "RW%",
      metric: "roundWin",
      numeric: true,
      sortable: true,
      sortValue: (row) => row.roundWinRate.value,
      rankingSample: (row) => row.rounds,
      render: (row) => (
        <MetricValue metric="roundWin" value={row.roundWinRate} sampleDisplay="hidden" />
      ),
    },
    {
      key: "ct",
      label: "CT%",
      metric: "roundWin",
      numeric: true,
      className: "hidden sm:table-cell",
      sortable: true,
      sortValue: (row) => row.sideWinRates.ct.value,
      rankingSample: (row) => row.sideWinRates.ct.denominator,
      render: (row) => (
        <MetricValue metric="roundWin" value={row.sideWinRates.ct} sampleDisplay="hidden" />
      ),
    },
    {
      key: "t",
      label: "T%",
      metric: "roundWin",
      numeric: true,
      className: "hidden sm:table-cell",
      sortable: true,
      sortValue: (row) => row.sideWinRates.t.value,
      rankingSample: (row) => row.sideWinRates.t.denominator,
      render: (row) => (
        <MetricValue metric="roundWin" value={row.sideWinRates.t} sampleDisplay="hidden" />
      ),
    },
    {
      key: "pistol",
      label: "Pistol Win%",
      metric: "pistol",
      numeric: true,
      className: "hidden lg:table-cell",
      sortable: true,
      sortValue: (row) => row.pistolWinRate.value,
      rankingSample: (row) => row.pistolWinRate.denominator,
      render: (row) => (
        <MetricValue metric="pistol" value={row.pistolWinRate} sampleDisplay="compact" />
      ),
    },
    {
      key: "opening",
      label: "Opening Success%",
      metric: "openingWin",
      numeric: true,
      className: "hidden lg:table-cell",
      sortable: true,
      sortValue: (row) =>
        performanceByTeam.get(row.team.entityKey)?.slices.overall.opening.successRate.value,
      rankingSample: (row) =>
        performanceByTeam.get(row.team.entityKey)?.slices.overall.opening.successRate.denominator ??
        null,
      render: (row) => {
        const value = performanceByTeam.get(row.team.entityKey)?.slices.overall.opening.successRate;
        return value ? (
          <MetricValue metric="openingWin" value={value} sampleDisplay="compact" />
        ) : (
          "—"
        );
      },
    },
  ];
  const playerColumns: StatsDataColumn<(typeof playersWithTeam)[number]>[] = [
    {
      key: "player",
      label: "Player",
      render: (row) => (
        <PlayerProfileLink userId={row.player.entityKey} className="font-medium">
          {row.player.displayName}
        </PlayerProfileLink>
      ),
    },
    {
      key: "team",
      label: "Team",
      className: "hidden lg:table-cell",
      render: (row) =>
        row.teamEntries.length ? (
          <span>
            {row.teamEntries.map((team, index) => (
              <React.Fragment key={team.id}>
                {index > 0 ? " / " : null}
                <TeamProfileLink
                  profileHref={teamLinks?.[team.id] ?? `/${seasonSlug}/teams/${team.id}`}
                  className="hover:text-[var(--color-accent)]"
                >
                  {team.name}
                </TeamProfileLink>
              </React.Fragment>
            ))}
          </span>
        ) : (
          "—"
        ),
    },
    {
      key: "rounds",
      label: "Rounds",
      numeric: true,
      sortable: true,
      sortValue: (row) => row.slices.overall.sample.rounds,
      render: (row) => row.slices.overall.sample.rounds,
    },
    {
      key: "kpr",
      label: "KPR",
      metric: "kpr",
      numeric: true,
      sortable: true,
      sortValue: (row) => row.slices.overall.combat.killsPerRound.value,
      rankingSample: (row) => row.slices.overall.sample.rounds,
      render: (row) => (
        <MetricValue
          metric="kpr"
          value={row.slices.overall.combat.killsPerRound}
          sampleDisplay="hidden"
        />
      ),
    },
    {
      key: "damage",
      label: "ADR",
      metric: "damagePerRound",
      numeric: true,
      className: "hidden sm:table-cell",
      sortable: true,
      sortValue: (row) => row.slices.overall.combat.damagePerRound.value,
      rankingSample: (row) => row.slices.overall.sample.rounds,
      render: (row) => (
        <MetricValue
          metric="damagePerRound"
          value={row.slices.overall.combat.damagePerRound}
          sampleDisplay="hidden"
        />
      ),
    },
    {
      key: "kast",
      label: "KAST",
      metric: "kast",
      numeric: true,
      className: "hidden sm:table-cell",
      sortable: true,
      sortValue: (row) => row.slices.overall.kast.value,
      rankingSample: (row) => row.slices.overall.sample.rounds,
      render: (row) => (
        <MetricValue metric="kast" value={row.slices.overall.kast} sampleDisplay="hidden" />
      ),
    },
    {
      key: "opening",
      label: "Opening Success%",
      metric: "openingWin",
      numeric: true,
      sortable: true,
      sortValue: (row) => row.slices.overall.opening.successRate.value,
      rankingSample: (row) => row.slices.overall.opening.successRate.denominator,
      render: (row) => (
        <MetricValue
          metric="openingWin"
          value={row.slices.overall.opening.successRate}
          sampleDisplay="compact"
        />
      ),
    },
    {
      key: "trade",
      label: "Trade/100r",
      metric: "trade",
      numeric: true,
      className: "hidden lg:table-cell",
      sortable: true,
      sortValue: (row) => row.slices.overall.trade.tradeKillsPerRound.value,
      rankingSample: (row) => row.slices.overall.sample.rounds,
      render: (row) => (
        <MetricValue
          metric="trade"
          value={row.slices.overall.trade.tradeKillsPerRound}
          sampleDisplay="hidden"
        />
      ),
    },
  ];
  const economyColumns: StatsDataColumn<EconomyRow>[] = [
    {
      key: "economy",
      label: "Economy",
      render: (row) =>
        `${formatEconomyLabel(row.lowEconomy)} / ${formatEconomyLabel(row.highEconomy)}`,
    },
    {
      key: "rounds",
      label: "Rounds",
      numeric: true,
      sortable: true,
      sortValue: (row) => row.sample.denominator,
      render: (row) => row.sample.denominator,
    },
    {
      key: "win",
      label: "Eco/Semi Win%",
      metric: "ecoSemi",
      numeric: true,
      sortable: true,
      sortValue: (row) => row.sample.value,
      rankingSample: (row) => row.sample.denominator,
      render: (row) => <MetricValue metric="ecoSemi" value={row.sample} sampleDisplay="compact" />,
    },
  ];

  return (
    <>
      <section className="space-y-5">
        <header>
          <h2 className="text-xl font-semibold">{mapName}</h2>
          <p className="mt-1 text-sm text-[var(--color-fg-mid)]">
            {playedMaps} map{playedMaps === 1 ? "" : "s"} · {roundCount} round
            {roundCount === 1 ? "" : "s"}
            {partialCoverage
              ? ` · Coverage ${detail.coverage.detailedMaps}/${detail.coverage.completedMaps}`
              : ""}
          </p>
        </header>
        <MetricFamilyTabs
          label="Map workspace"
          value={tab}
          options={tabs}
          onChange={setTab}
          panelClassName="mt-5 space-y-5"
        >
          {tab === "overview" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <MetricPanel title="Map Selection">
                <dl className="grid grid-cols-3 gap-3">
                  <div>
                    <dt className="text-xs text-[var(--color-fg-mid)]">Picks</dt>
                    <dd className="font-semibold tabular-nums">{bp?.picks ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--color-fg-mid)]">Bans</dt>
                    <dd className="font-semibold tabular-nums">{bp?.bans ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--color-fg-mid)]">Deciders</dt>
                    <dd className="font-semibold tabular-nums">{bp?.deciders ?? 0}</dd>
                  </div>
                </dl>
              </MetricPanel>
              <MetricPanel title="Round Profile">
                {mapAnalytics ? (
                  <dl className="grid grid-cols-2 gap-3">
                    <div>
                      <dt>
                        <StatsMetricLabel metric="roundWin">CT / T</StatsMetricLabel>
                      </dt>
                      <dd className="flex flex-wrap gap-2">
                        <MetricValue
                          metric="roundWin"
                          value={mapAnalytics.sideWinRates.ct}
                          sampleLabel="CT rounds"
                        />
                        <MetricValue
                          metric="roundWin"
                          value={mapAnalytics.sideWinRates.t}
                          sampleLabel="T rounds"
                        />
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <StatsMetricLabel metric="pistol">Pistol CT / T</StatsMetricLabel>
                      </dt>
                      <dd className="flex flex-wrap gap-2">
                        <MetricValue
                          metric="pistol"
                          value={mapAnalytics.pistolSideWinRates.ct}
                          sampleLabel="CT pistol rounds"
                        />
                        <MetricValue
                          metric="pistol"
                          value={mapAnalytics.pistolSideWinRates.t}
                          sampleLabel="T pistol rounds"
                        />
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <StatsMetricLabel metric="openingConversion">
                          {STATS_METRICS.openingConversion.label}
                        </StatsMetricLabel>
                      </dt>
                      <dd>
                        {performanceMap ? (
                          <MetricValue
                            metric="openingConversion"
                            value={performanceMap.opening.conversionRate}
                          />
                        ) : (
                          "—"
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <StatsMetricLabel metric="openingComeback">
                          {STATS_METRICS.openingComeback.label}
                        </StatsMetricLabel>
                      </dt>
                      <dd>
                        {performanceMap ? (
                          <MetricValue
                            metric="openingComeback"
                            value={performanceMap.opening.comebackRate}
                          />
                        ) : (
                          "—"
                        )}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm text-[var(--color-fg-mid)]">暂无完整回合数据。</p>
                )}
              </MetricPanel>
            </div>
          )}

          {tab === "teams" && (
            <StatsDataTable
              rows={detail.analytics.teams}
              rankingBaselineRows={detail.analytics.teams}
              columns={teamColumns}
              rowKey={(row) => row.team.entityKey}
              initialSortKey="rw"
              emptyLabel="暂无队伍统计"
            />
          )}
          {tab === "players" && (
            <StatsDataTable
              rows={playersWithTeam}
              rankingBaselineRows={playersWithTeam}
              columns={playerColumns}
              rowKey={(row) => row.player.entityKey}
              initialSortKey="opening"
              emptyLabel="暂无选手统计"
            />
          )}
          {tab === "economy" && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <MetricPanel
                  title={<StatsMetricLabel metric="pistol">Pistol CT / T</StatsMetricLabel>}
                >
                  <div className="flex flex-wrap gap-3 text-sm">
                    <span>
                      CT{" "}
                      <MetricValue
                        metric="pistol"
                        value={detail.analytics.totals.pistolSideWinRates.ct}
                        sampleLabel="CT pistol rounds"
                      />
                    </span>
                    <span>
                      T{" "}
                      <MetricValue
                        metric="pistol"
                        value={detail.analytics.totals.pistolSideWinRates.t}
                        sampleLabel="T pistol rounds"
                      />
                    </span>
                  </div>
                </MetricPanel>
                <MetricPanel
                  title={
                    <StatsMetricLabel metric="conversion">
                      {STATS_METRICS.conversion.label}
                    </StatsMetricLabel>
                  }
                >
                  <MetricValue
                    metric="conversion"
                    value={detail.analytics.totals.round2.conversionRate}
                  />
                </MetricPanel>
                <MetricPanel
                  title={
                    <StatsMetricLabel metric="break">{STATS_METRICS.break.label}</StatsMetricLabel>
                  }
                >
                  <MetricValue metric="break" value={detail.analytics.totals.round2.breakRate} />
                </MetricPanel>
                <MetricPanel title={<StatsMetricLabel metric="fiveVFour">5v4</StatsMetricLabel>}>
                  <MetricValue
                    metric="fiveVFour"
                    value={detail.analytics.totals.manAdvantageWinRates["5v4"]}
                  />
                </MetricPanel>
                <MetricPanel title={<StatsMetricLabel metric="fourVFive">4v5</StatsMetricLabel>}>
                  <MetricValue
                    metric="fourVFive"
                    value={detail.analytics.totals.manAdvantageWinRates["4v5"]}
                  />
                </MetricPanel>
                <MetricPanel
                  title={<StatsMetricLabel metric="ecoSemi">Eco/Semi Win%</StatsMetricLabel>}
                >
                  <MetricValue
                    metric="ecoSemi"
                    value={detail.analytics.totals.ecoSemiUpsetWinRate}
                  />
                </MetricPanel>
              </div>
              <MetricPanel title="Economy Matchups">
                <StatsDataTable
                  embedded
                  rows={economyVsFullRows(detail.analytics.totals.economyVsFullWinRates)}
                  columns={economyColumns}
                  rowKey={(row) => `${row.lowEconomy}:${row.highEconomy}`}
                  emptyLabel="暂无经济样本"
                />
              </MetricPanel>
            </div>
          )}
        </MetricFamilyTabs>
      </section>
      <ContentReady module="statistics" phase="primary" />
    </>
  );
}
