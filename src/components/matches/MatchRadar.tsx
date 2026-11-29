"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  getMap,
  getSnapshotIndex,
  resolveSnapshot,
  type MapDefinition,
  type MapLayer,
} from "@cs2-toolkit/game-data";
import {
  checkMapAssetCompatibility,
  createAssetProvider,
  type AssetsManifest,
  type RadarAssetProvider,
  type VerifiedMapAssets,
} from "@cs2-toolkit/assets";
import {
  RealtimePresenter,
  createRadarMapInfo,
  type RadarPoint,
  type RadarStatus,
  type RadarViewFrame,
} from "@cs2-toolkit/radar";
import { RadarView, type RadarRenderSource } from "@cs2-toolkit/radar/react";
import { liveBoundary, type LiveFreshness } from "@/lib/mizar/live-viewer-state";
import type { PublicLiveMatchProjection } from "@/lib/mizar/live-projection";
import { publicPlayerLabels } from "@/lib/mizar/live-presentation";

const DEFAULT_ASSET_BASE = "/vendor/cs2-assets";

/**
 * Explicit compatibility table for legacy public protocol calibration revisions.
 * Unknown revisions must never silently fall back to `latest`.
 */
const KNOWN_CALIBRATION_REVISIONS: Readonly<Record<string, string>> = {
  "cs2-overview/2026-09-16": "2026-11-23-build-26879581",
};

const providerCache = new Map<string, Promise<RadarAssetProvider>>();

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

function loadAssetProvider(baseUrl: string): Promise<RadarAssetProvider> {
  const normalized = normalizeBaseUrl(baseUrl);
  const existing = providerCache.get(normalized);
  if (existing) return existing;

  const promise = fetch(`${normalized}/manifest.json`)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`cs2_assets_manifest_unavailable:${response.status}`);
      }
      const manifest = (await response.json()) as AssetsManifest;
      return createAssetProvider({ manifest, baseUrl: normalized });
    })
    .catch((error) => {
      providerCache.delete(normalized);
      throw error;
    });

  providerCache.set(normalized, promise);
  return promise;
}

export function resolveMapDefinitionForRadar(
  mapName: string,
  calibrationRevision: string | null | undefined,
): MapDefinition | null {
  if (!calibrationRevision) return null;

  const mappedRevision = KNOWN_CALIBRATION_REVISIONS[calibrationRevision];
  if (mappedRevision) {
    const resolved = resolveSnapshot({ mode: "historical", revision: mappedRevision });
    if (resolved.status !== "exact" || !resolved.snapshot) return null;
    return getMap(resolved.snapshot, mapName);
  }

  if (/^[0-9a-f]{64}$/i.test(calibrationRevision)) {
    const index = getSnapshotIndex();
    for (const entry of index.revisions) {
      const resolved = resolveSnapshot({ mode: "historical", revision: entry.revision });
      if (resolved.status !== "exact" || !resolved.snapshot) continue;
      const candidate = getMap(resolved.snapshot, mapName);
      if (
        candidate &&
        candidate.calibration.calibrationSha256.toLowerCase() === calibrationRevision.toLowerCase()
      ) {
        return candidate;
      }
    }
  }

  return null;
}

function mapLayerToToolkit(layer: "single" | "upper" | "lower"): MapLayer {
  if (layer === "upper") return "default";
  return layer;
}

function mapPointToToolkit(point: {
  x: number;
  y: number;
  layer: "single" | "upper" | "lower";
}): RadarPoint {
  return {
    x: point.x,
    y: point.y,
    layer: mapLayerToToolkit(point.layer),
  };
}

export function toRadarViewFrame(
  snapshot: PublicLiveMatchProjection,
  mapDef: MapDefinition,
  sequence: number,
): RadarViewFrame | null {
  const radar = snapshot.radar;
  if (!radar) return null;

  const labels = publicPlayerLabels(snapshot.players);
  const mapInfo = createRadarMapInfo(mapDef);

  return {
    boundary: liveBoundary(snapshot),
    sequence,
    mapId: mapDef.id,
    calibrationRevision: radar.calibrationRevision,
    mapInfo,
    layers: radar.layers.map(mapLayerToToolkit),
    activeLayer: radar.activeLayer ? mapLayerToToolkit(radar.activeLayer) : null,
    sampleGapMs: 1500,
    payload: {
      players: radar.players.map((player) => ({
        sourcePlayerId: player.sourcePlayerId,
        side: player.side,
        lifeState: player.lifeState,
        position: player.position ? mapPointToToolkit(player.position) : null,
        facing: player.facing,
        label: labels.get(player.sourcePlayerId) ?? "?",
      })),
      bomb:
        radar.bomb || snapshot.bomb
          ? {
              position: radar.bomb?.position ? mapPointToToolkit(radar.bomb.position) : null,
              state: snapshot.bomb?.state ?? null,
              sourcePlayerId: snapshot.bomb?.carrierSourceId ?? null,
            }
          : null,
      grenades: radar.utility.map((item) => ({
        sourceEntityId: item.sourceEntityId,
        kind: item.kind,
        ownerSourceId: item.ownerSourceId,
        position: item.position ? mapPointToToolkit(item.position) : null,
        lifetimeSeconds: item.lifetimeSeconds,
        effectTimeSeconds: item.effectTimeSeconds,
        flames: item.flames.map((flame) => ({
          sourceFlameId: flame.sourceFlameId,
          position: mapPointToToolkit(flame.position),
        })),
      })),
      retainEffectAnchors: false,
    },
  };
}

export function MatchRadar({
  snapshot,
  freshness,
  revision,
  sequence,
  assetBaseUrl = DEFAULT_ASSET_BASE,
}: {
  snapshot: PublicLiveMatchProjection;
  freshness: LiveFreshness;
  revision: number;
  sequence: number;
  assetBaseUrl?: string;
}) {
  const radar = snapshot.radar;
  const normalizedBaseUrl = normalizeBaseUrl(assetBaseUrl);

  const [providerState, setProviderState] = useState<{
    baseUrl: string;
    provider: RadarAssetProvider | null;
    error: boolean;
  }>({ baseUrl: normalizedBaseUrl, provider: null, error: false });

  useEffect(() => {
    let cancelled = false;
    loadAssetProvider(normalizedBaseUrl).then(
      (loadedProvider) => {
        if (!cancelled) {
          setProviderState({
            baseUrl: normalizedBaseUrl,
            provider: loadedProvider,
            error: false,
          });
        }
      },
      () => {
        if (!cancelled) {
          setProviderState({
            baseUrl: normalizedBaseUrl,
            provider: null,
            error: true,
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [normalizedBaseUrl]);

  const provider = providerState.baseUrl === normalizedBaseUrl ? providerState.provider : null;
  const manifestFailed = providerState.baseUrl === normalizedBaseUrl && providerState.error;

  const mapDef = useMemo(
    () => (radar ? resolveMapDefinitionForRadar(radar.mapName, radar.calibrationRevision) : null),
    [radar],
  );

  const compatibility = useMemo(
    () => (mapDef && provider ? checkMapAssetCompatibility(mapDef, provider) : null),
    [mapDef, provider],
  );

  const verifiedAssets: VerifiedMapAssets | null = compatibility?.compatible
    ? compatibility.verifiedAssets
    : null;

  const compatible = Boolean(
    radar && mapDef && !manifestFailed && (provider === null || compatibility?.compatible === true),
  );

  const [radarStatus, setRadarStatus] = useState<RadarStatus>("loading");

  const presenterRef = useRef<RealtimePresenter | null>(null);
  const listenersRef = useRef(new Set<() => void>());
  const revisionRef = useRef(revision);

  const radarSource = useMemo<RadarRenderSource>(
    () => ({
      getState(now, options) {
        const presenter = presenterRef.current;
        if (!presenter) return null;
        presenter.tick(now, true, options?.reducedMotion);
        return presenter.getRenderState(now, options?.reducedMotion);
      },
      subscribe(listener) {
        listenersRef.current.add(listener);
        return () => {
          listenersRef.current.delete(listener);
        };
      },
    }),
    [],
  );

  const frame = useMemo(
    () =>
      compatible && mapDef && freshness !== "unavailable"
        ? toRadarViewFrame(snapshot, mapDef, sequence)
        : null,
    [compatible, mapDef, freshness, snapshot, sequence],
  );

  useEffect(() => {
    if (revisionRef.current !== revision) {
      revisionRef.current = revision;
      presenterRef.current?.reset();
    }
  }, [revision]);

  useEffect(() => {
    if (!compatible || !verifiedAssets) {
      presenterRef.current?.reset();
      return;
    }
    if (freshness === "stale" || !frame) {
      return;
    }
    presenterRef.current ??= new RealtimePresenter();
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    presenterRef.current.accept(frame, now);
    for (const listener of listenersRef.current) {
      listener();
    }
  }, [compatible, verifiedAssets, freshness, frame]);

  const unavailable =
    !compatible || manifestFailed || freshness === "unavailable" || radarStatus === "unavailable";

  const showStaticFallback = Boolean(
    !unavailable && verifiedAssets && (freshness === "stale" || radarStatus === "recovering"),
  );

  const showLoading =
    !unavailable &&
    !showStaticFallback &&
    (!provider || !verifiedAssets || radarStatus === "loading");

  return (
    <div className="min-w-0 border border-[var(--color-border)] bg-[var(--color-panel-low)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
        <h3 className="text-sm font-semibold">战术雷达</h3>
        <span className="text-xs text-[var(--color-fg-dim)]">
          {radar?.layers.length === 2 ? "上下层" : "全图"}
          {freshness === "stale" ? " · 画面已暂停" : ""}
        </span>
      </div>
      <div className="relative aspect-square p-2" aria-label="比赛战术雷达">
        {showStaticFallback && verifiedAssets && (
          <div
            className="radar-static pointer-events-none absolute inset-2 z-10 grid"
            aria-hidden="true"
            data-testid="radar-static-fallback"
          >
            {Object.entries(verifiedAssets.floors).map(([floor, descriptor]) =>
              descriptor ? (
                <div
                  key={floor}
                  style={{
                    backgroundImage: `url("${descriptor.url}")`,
                    backgroundSize: "contain",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                  }}
                />
              ) : null,
            )}
          </div>
        )}

        {!unavailable && provider && verifiedAssets && (
          <RadarView
            source={radarSource}
            assetProvider={provider}
            verifiedAssets={verifiedAssets}
            paused={freshness === "stale"}
            className="h-full w-full"
            ariaLabel="比赛战术雷达画布"
            onStatusChange={setRadarStatus}
          />
        )}

        {(unavailable || showLoading) && (
          <div
            className="absolute inset-2 z-20 flex items-center justify-center bg-[var(--color-panel-low)]/90 p-6 text-center text-sm text-[var(--color-fg-dim)]"
            role="status"
          >
            {unavailable ? "雷达暂不可用，比赛数据仍可查看" : "正在加载地图…"}
          </div>
        )}
      </div>
    </div>
  );
}
