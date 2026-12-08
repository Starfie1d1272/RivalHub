import "server-only";

import { z } from "zod";
import { providerFailureMetadata } from "@/lib/observability/provider-failure";
import { captureException, logEvent } from "@/lib/observability/server";
import { readEffectiveSteamApiKey } from "@/lib/settings/service";

const httpsUrl = z
  .string()
  .url()
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Steam 官方链接必须使用 HTTPS");
const optionalHttpsUrl = httpsUrl.nullish();

const summaryResponse = z.object({
  response: z.object({
    players: z.array(
      z.object({
        steamid: z.string(),
        personaname: z.string().min(1),
        profileurl: httpsUrl,
        avatarfull: optionalHttpsUrl,
      }),
    ),
  }),
});

export interface SteamProfileSummary {
  steam64: string;
  personaName: string;
  profileUrl: string;
  avatarUrl: string | null;
}

export type SteamProfileLookup =
  | { status: "ok"; profiles: Map<string, SteamProfileSummary> }
  | { status: "unconfigured" }
  | { status: "failed" };

export const STEAM_SUMMARY_BATCH_SIZE = 100;

/** Safe projection only; GetPlayerSummaries accepts at most 100 SteamIDs. */
export async function getSteamPlayerSummaries(
  steam64s: readonly string[],
  timeoutMs = 3000,
): Promise<SteamProfileLookup> {
  const key = await readEffectiveSteamApiKey();
  if (!key) {
    logEvent({
      level: "warn",
      event: "provider.steam.unconfigured",
      scope: "provider",
      operation: "steam.profile_lookup",
      errorClass: "dependency",
      retryable: false,
      safeContext: { provider: "steam" },
    });
    return { status: "unconfigured" };
  }
  const ids = [...new Set(steam64s.filter((id) => /^\d{17}$/.test(id)))];
  const profiles = new Map<string, SteamProfileSummary>();
  for (let offset = 0; offset < ids.length; offset += STEAM_SUMMARY_BATCH_SIZE) {
    const batch = ids.slice(offset, offset + STEAM_SUMMARY_BATCH_SIZE);
    try {
      const response = await fetch(
        `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${encodeURIComponent(key)}&steamids=${batch.join(",")}`,
        {
          signal: AbortSignal.timeout(timeoutMs),
          cache: "no-store",
        },
      );
      if (!response.ok) {
        logEvent({
          level: "warn",
          event: "provider.steam.http_failure",
          scope: "provider",
          operation: "steam.profile_lookup",
          errorClass: "dependency",
          retryable: response.status >= 500 || response.status === 429,
          safeContext: { provider: "steam", httpStatus: response.status },
        });
        return { status: "failed" };
      }
      const parsed = summaryResponse.safeParse(await response.json());
      if (!parsed.success) throw new Error("Invalid Steam summary response");
      for (const player of parsed.data.response.players) {
        if (!batch.includes(player.steamid)) continue;
        profiles.set(player.steamid, {
          steam64: player.steamid,
          personaName: player.personaname,
          profileUrl: player.profileurl,
          avatarUrl: player.avatarfull ?? null,
        });
      }
    } catch (error) {
      // Provider exceptions may contain the credential-bearing request URL.
      captureException("provider.steam.failure", new Error("Steam profile lookup failed"), {
        scope: "provider",
        operation: "steam.profile_lookup",
        provider: "steam",
        errorClass: "dependency",
        retryable: true,
        safeContext: providerFailureMetadata(error),
      });
      return { status: "failed" };
    }
  }
  return { status: "ok", profiles };
}

export type SteamConnectivityFailure =
  "unconfigured" | "auth_failed" | "rate_limited" | "upstream_failed" | "network_failed";

export type SteamConnectivityResult =
  | { ok: true; summary: string }
  | { ok: false; category: SteamConnectivityFailure; summary: string };

const STEAM_CONNECTIVITY_SUMMARIES: Record<SteamConnectivityFailure, string> = {
  unconfigured: "尚未填写 Steam API Key。",
  auth_failed: "Steam API Key 无效或已失效，请重新申请。",
  rate_limited: "Steam 接口触发频率限制，请稍后再试。",
  upstream_failed: "Steam 接口返回异常，请稍后再试。",
  network_failed: "无法连接 Steam 接口，请检查服务器网络。",
};

/** A single known public profile is enough to prove key and connectivity. */
const STEAM_CONNECTIVITY_PROBE_ID = "76561197960287930";

export async function testSteamConnectivity(timeoutMs = 8000): Promise<SteamConnectivityResult> {
  const key = await readEffectiveSteamApiKey();
  if (!key)
    return {
      ok: false,
      category: "unconfigured",
      summary: STEAM_CONNECTIVITY_SUMMARIES.unconfigured,
    };
  try {
    const response = await fetch(
      `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${encodeURIComponent(key)}&steamids=${STEAM_CONNECTIVITY_PROBE_ID}`,
      { signal: AbortSignal.timeout(timeoutMs), cache: "no-store" },
    );
    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        category: "auth_failed",
        summary: STEAM_CONNECTIVITY_SUMMARIES.auth_failed,
      };
    }
    if (response.status === 429) {
      return {
        ok: false,
        category: "rate_limited",
        summary: STEAM_CONNECTIVITY_SUMMARIES.rate_limited,
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        category: "upstream_failed",
        summary: STEAM_CONNECTIVITY_SUMMARIES.upstream_failed,
      };
    }
    const parsed = summaryResponse.safeParse(await response.json());
    if (!parsed.success) {
      return {
        ok: false,
        category: "upstream_failed",
        summary: STEAM_CONNECTIVITY_SUMMARIES.upstream_failed,
      };
    }
    return { ok: true, summary: "Steam 接口连通正常。" };
  } catch (error) {
    captureException(
      "provider.steam.connectivity_failure",
      new Error("Steam connectivity test failed"),
      {
        scope: "provider",
        operation: "steam.connectivity_test",
        provider: "steam",
        errorClass: "dependency",
        retryable: true,
        safeContext: providerFailureMetadata(error),
      },
    );
    return {
      ok: false,
      category: "network_failed",
      summary: STEAM_CONNECTIVITY_SUMMARIES.network_failed,
    };
  }
}
