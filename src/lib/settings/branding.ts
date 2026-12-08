import "server-only";

import { APP_BRAND } from "@/lib/branding";

import { readEffectiveBrand, readInstanceLogoPath } from "./service";

export interface SiteBrand {
  name: string;
  shortName: string;
  description: string;
  logoAssetId: string | null;
  /** Public URL of the stored organisation logo, when one is configured. */
  logoPath: string | null;
  titleTemplate: string;
  footerLabel: string;
  repositoryUrl: string;
  managedByEnv: boolean;
}

/**
 * The canonical server-side brand. `APP_BRAND` stays the client-safe default
 * contract; stored or deployment-managed values win as soon as they exist.
 */
export async function readSiteBrand(): Promise<SiteBrand> {
  const brand = await readEffectiveBrand();
  const name = brand.name || APP_BRAND.name;
  const shortName = brand.shortName || name;
  return {
    name,
    shortName,
    description: brand.description || APP_BRAND.description,
    logoAssetId: brand.logoAssetId,
    logoPath: await readInstanceLogoPath(),
    titleTemplate: `%s | ${shortName}`,
    footerLabel: `${shortName} · 电竞社群赛事`,
    repositoryUrl: APP_BRAND.repositoryUrl,
    managedByEnv: brand.managedByEnv,
  };
}
