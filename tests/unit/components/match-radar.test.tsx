import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RadarStatus } from "@cs2-toolkit/radar";
import type { RadarViewProps } from "@cs2-toolkit/radar/react";
import { liveSnapshotV1Schema } from "@/lib/mizar/protocol";
import { projectPublicLive } from "@/lib/mizar/live-projection";

let latestRadarViewProps: RadarViewProps | null = null;

vi.mock("@cs2-toolkit/radar/react", async () => {
  const actual = await vi.importActual<typeof import("@cs2-toolkit/radar/react")>(
    "@cs2-toolkit/radar/react",
  );
  return {
    ...actual,
    RadarView: (props: RadarViewProps) => {
      latestRadarViewProps = props;
      return (
        <canvas
          data-testid="mock-radar-canvas"
          data-paused={String(Boolean(props.paused))}
          aria-label={props.ariaLabel}
        />
      );
    },
  };
});

import {
  MATCH_RADAR_THEME,
  MatchRadar,
  resolveMapDefinitionForRadar,
  toRadarViewFrame,
} from "@/components/matches/MatchRadar";

const syncedManifest = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/vendor/cs2-assets/manifest.json"), "utf8"),
);

const radarFixture = liveSnapshotV1Schema.parse(
  JSON.parse(
    readFileSync(
      resolve(process.cwd(), "tests/fixtures/contracts/mizar-live-snapshot-v1.radar.json"),
      "utf8",
    ),
  ),
);

function makeProjection(overrides: Partial<typeof radarFixture> = {}) {
  const parsed = liveSnapshotV1Schema.parse({
    ...radarFixture,
    ...overrides,
  });
  return projectPublicLive(parsed, 1, "2026-09-28T00:00:01.000Z");
}

function fireReadyAndRendered(mapId = "de_nuke", sequence: number | null = 1) {
  act(() => {
    latestRadarViewProps?.onStatusChange?.("ready" as RadarStatus);
    latestRadarViewProps?.onFrameRendered?.({
      sequence,
      sampleSequence: null,
      mapId,
    });
  });
}

describe("MatchRadar", () => {
  beforeEach(() => {
    latestRadarViewProps = null;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => syncedManifest,
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("maps mizar-live-snapshot-v1.radar.json to a verified RadarViewFrame and transitions loading -> ready", async () => {
    const projection = makeProjection({
      players: [
        {
          sourcePlayerId: "source-a",
          canonicalPlayerId: "player-a",
          identityEvidence: "canonical",
          lineupEvidence: "current",
          displayName: "Alpha",
          side: "CT",
          lifeState: "alive",
          health: 100,
          armor: 100,
          hasHelmet: true,
          hasDefuser: true,
          money: 4000,
          equipmentValue: 4500,
          activeWeapon: { name: "weapon_ak47", ammoClip: 30, ammoReserve: 90 },
          stats: { kills: 1, assists: 0, deaths: 0, liveAdr: 100, completedAdr: 100 },
        },
      ],
      bomb: { state: "carried", carrierSourceId: "source-a", action: null },
    });

    const mapDef = resolveMapDefinitionForRadar("de_nuke", "cs2-overview/2026-09-16");
    expect(mapDef?.id).toBe("de_nuke");
    const frame = toRadarViewFrame(projection, mapDef!, 1);
    expect(frame).not.toBeNull();
    expect(frame?.layers).toEqual(["default", "lower"]);
    expect(frame?.activeLayer).toBe("default");
    expect(frame?.sampleGapMs).toBe(1500);
    expect(frame?.payload.retainEffectAnchors).toBe(false);
    expect(frame?.payload.players[0]?.label).toBe("1");
    expect(frame?.payload.players[0]?.hasDefuseKit).toBe(true);
    expect(frame?.payload.bomb?.sourcePlayerId).toBe("source-a");

    render(
      <MatchRadar
        snapshot={projection}
        freshness="fresh"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-ready"
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("正在加载地图…");
    await waitFor(() => expect(screen.getByTestId("mock-radar-canvas")).toBeInTheDocument());
    expect(latestRadarViewProps?.verifiedAssets?.mapId).toBe("de_nuke");
    expect(latestRadarViewProps?.theme).toBe(MATCH_RADAR_THEME);
    expect(latestRadarViewProps?.theme?.artwork).toMatchObject({
      activeFloorAlpha: 0.86,
      inactiveFloorAlpha: 0.86,
      unknownFloorAlpha: 0.86,
    });
    expect(latestRadarViewProps?.theme?.presentation).toEqual({
      playerScale: 0.85,
      entityFloorEmphasis: "equal",
      defuseKitStyle: "text",
      smokeTimerStyle: "seconds",
      bombStyle: "icon",
      projectileOutline: "subtle",
    });

    fireReadyAndRendered("de_nuke", 1);

    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByTestId("radar-static-fallback")).toBeNull();
    const state = latestRadarViewProps?.source?.getState(1000);
    expect(state?.mapId).toBe("de_nuke");
    expect(state?.players).toHaveLength(1);
    expect(state?.players[0]?.hasDefuseKit).toBe(true);
  });

  it("maps hasDefuseKit to false when hasDefuser is false, null, or player metadata is missing", () => {
    const mapDef = resolveMapDefinitionForRadar("de_nuke", "cs2-overview/2026-09-16")!;
    const projection = makeProjection({
      players: [
        {
          sourcePlayerId: "source-a",
          canonicalPlayerId: "player-a",
          identityEvidence: "canonical",
          lineupEvidence: "current",
          displayName: "Alpha",
          side: "CT",
          lifeState: "alive",
          health: 100,
          armor: 100,
          hasHelmet: true,
          hasDefuser: false,
          money: 2000,
          equipmentValue: 2500,
          activeWeapon: null,
          stats: { kills: 0, assists: 0, deaths: 0, liveAdr: 0, completedAdr: 0 },
        },
        {
          sourcePlayerId: "source-b",
          canonicalPlayerId: "player-b",
          identityEvidence: "canonical",
          lineupEvidence: "current",
          displayName: "Bravo",
          side: "CT",
          lifeState: "alive",
          health: 100,
          armor: 0,
          hasHelmet: false,
          hasDefuser: null,
          money: 800,
          equipmentValue: 1000,
          activeWeapon: null,
          stats: { kills: 0, assists: 0, deaths: 0, liveAdr: 0, completedAdr: 0 },
        },
      ],
      radar: {
        ...radarFixture.radar!,
        players: [
          radarFixture.radar!.players[0]!,
          {
            ...radarFixture.radar!.players[0]!,
            sourcePlayerId: "source-b",
            canonicalPlayerId: "player-b",
          },
          {
            ...radarFixture.radar!.players[0]!,
            sourcePlayerId: "source-missing",
            canonicalPlayerId: null,
          },
        ],
      },
    });

    const frame = toRadarViewFrame(projection, mapDef, 1);
    expect(frame?.payload.players.map((p) => p.hasDefuseKit)).toEqual([false, false, false]);
  });

  it("refuses unknown calibrationRevision without falling back to latest", async () => {
    expect(resolveMapDefinitionForRadar("de_nuke", "cs2-overview/unknown")).toBeNull();
    expect(resolveMapDefinitionForRadar("de_nuke", "latest")).toBeNull();
    expect(resolveMapDefinitionForRadar("de_nuke", null)).toBeNull();

    const projection = makeProjection({
      radar: {
        ...radarFixture.radar!,
        calibrationRevision: "cs2-overview/unknown",
      },
    });

    render(
      <MatchRadar
        snapshot={projection}
        freshness="fresh"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-unknown"
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("雷达暂不可用，比赛数据仍可查看");
    expect(screen.queryByTestId("mock-radar-canvas")).toBeNull();
  });

  it("freezes last rendered frame without covering canvas with static fallback when stale after onFrameRendered", async () => {
    const initial = makeProjection();
    const { rerender } = render(
      <MatchRadar
        snapshot={initial}
        freshness="fresh"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-stale-rendered"
      />,
    );

    await waitFor(() => expect(screen.getByTestId("mock-radar-canvas")).toBeInTheDocument());
    fireReadyAndRendered("de_nuke", 1);
    expect(latestRadarViewProps?.source?.getState(1000)?.sequence).toBe(1);

    const staleUpdate = makeProjection({
      cursor: { ...radarFixture.cursor, runtimeSeq: 2, programReceiveSequence: 2 },
    });
    rerender(
      <MatchRadar
        snapshot={staleUpdate}
        freshness="stale"
        revision={1}
        sequence={2}
        assetBaseUrl="/vendor/cs2-assets-stale-rendered"
      />,
    );

    expect(screen.getByText(/画面已暂停/)).toBeInTheDocument();
    expect(screen.getByTestId("mock-radar-canvas")).toHaveAttribute("data-paused", "true");
    expect(screen.queryByTestId("radar-static-fallback")).toBeNull();
    expect(latestRadarViewProps?.source?.getState(1500)?.sequence).toBe(1);
  });

  it("shows static fallback without loading overlay when stale before any frame has rendered", async () => {
    const initial = makeProjection();
    render(
      <MatchRadar
        snapshot={initial}
        freshness="stale"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-stale-unrendered"
      />,
    );

    await waitFor(() => expect(screen.getByTestId("mock-radar-canvas")).toBeInTheDocument());
    expect(screen.getByText(/画面已暂停/)).toBeInTheDocument();
    expect(screen.getByTestId("mock-radar-canvas")).toHaveAttribute("data-paused", "true");
    expect(screen.getByTestId("radar-static-fallback")).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps RadarView mounted on unavailable status and recovers when status returns to ready or map changes", async () => {
    const projection = makeProjection();
    const { rerender } = render(
      <MatchRadar
        snapshot={projection}
        freshness="fresh"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-unavail-recover"
      />,
    );

    await waitFor(() => expect(screen.getByTestId("mock-radar-canvas")).toBeInTheDocument());
    act(() => {
      latestRadarViewProps?.onStatusChange?.("unavailable" as RadarStatus);
    });

    expect(screen.getByRole("status")).toHaveTextContent("雷达暂不可用，比赛数据仍可查看");
    expect(screen.getByTestId("mock-radar-canvas")).toBeInTheDocument();

    const mirageProjection = makeProjection({
      map: { ...radarFixture.map, name: "de_mirage" },
      radar: {
        ...radarFixture.radar!,
        mapName: "de_mirage",
        players: [],
      },
    });
    rerender(
      <MatchRadar
        snapshot={mirageProjection}
        freshness="fresh"
        revision={1}
        sequence={2}
        assetBaseUrl="/vendor/cs2-assets-unavail-recover"
      />,
    );
    expect(latestRadarViewProps?.verifiedAssets?.mapId).toBe("de_mirage");

    fireReadyAndRendered("de_mirage", 2);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByTestId("radar-static-fallback")).toBeNull();
  });

  it("degrades to unavailable message when manifest fails", async () => {
    const projection = makeProjection();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    render(
      <MatchRadar
        snapshot={projection}
        freshness="fresh"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-503"
      />,
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("雷达暂不可用，比赛数据仍可查看"),
    );
    expect(screen.queryByTestId("mock-radar-canvas")).toBeNull();
  });

  it("shows static fallback during recovering and restores live canvas on ready", async () => {
    const projection = makeProjection();
    render(
      <MatchRadar
        snapshot={projection}
        freshness="fresh"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-recover"
      />,
    );

    await waitFor(() => expect(screen.getByTestId("mock-radar-canvas")).toBeInTheDocument());
    fireReadyAndRendered("de_nuke", 1);

    act(() => {
      latestRadarViewProps?.onStatusChange?.("recovering" as RadarStatus);
    });

    expect(screen.getByTestId("radar-static-fallback")).toBeInTheDocument();
    expect(screen.getByTestId("mock-radar-canvas")).toBeInTheDocument();

    act(() => {
      latestRadarViewProps?.onStatusChange?.("ready" as RadarStatus);
    });

    expect(screen.queryByTestId("radar-static-fallback")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("resets rendered state and presenter history on 10s unavailable and on map/match switch during pause", async () => {
    const initial = makeProjection();
    const { rerender } = render(
      <MatchRadar
        snapshot={initial}
        freshness="fresh"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-boundary-reset"
      />,
    );

    await waitFor(() => expect(screen.getByTestId("mock-radar-canvas")).toBeInTheDocument());
    fireReadyAndRendered("de_nuke", 1);
    expect(latestRadarViewProps?.source?.getState(1000)?.players).toHaveLength(1);

    // Enter 10s unavailable -> clears history & rendered state, keeps RadarView mounted
    rerender(
      <MatchRadar
        snapshot={initial}
        freshness="unavailable"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-boundary-reset"
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("雷达暂不可用，比赛数据仍可查看");
    expect(screen.getByTestId("mock-radar-canvas")).toBeInTheDocument();
    expect(latestRadarViewProps?.source?.getState(1200)).toBeNull();

    // Recover same streamKey to stale before onFrameRendered fires again -> hasRenderedFrame must remain false
    rerender(
      <MatchRadar
        snapshot={initial}
        freshness="stale"
        revision={1}
        sequence={1}
        assetBaseUrl="/vendor/cs2-assets-boundary-reset"
      />,
    );
    expect(screen.getByTestId("radar-static-fallback")).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();

    // Switch map while stale -> must not leak de_nuke players onto de_mirage and must show static fallback
    const mirageDuringStale = makeProjection({
      matchId: "local-match-2",
      map: { ...radarFixture.map, name: "de_mirage" },
      radar: {
        ...radarFixture.radar!,
        mapName: "de_mirage",
        players: [],
      },
    });
    rerender(
      <MatchRadar
        snapshot={mirageDuringStale}
        freshness="stale"
        revision={2}
        sequence={2}
        assetBaseUrl="/vendor/cs2-assets-boundary-reset"
      />,
    );
    expect(latestRadarViewProps?.verifiedAssets?.mapId).toBe("de_mirage");
    expect(screen.getByTestId("radar-static-fallback")).toBeInTheDocument();
    expect(latestRadarViewProps?.source?.getState(1500)).toBeNull();
  });
});
