import "server-only";
import { readSiteBrand } from "@/lib/settings/branding";
import { version } from "../../../package.json";

/** Deployment-layer switch; it must stay synchronous and free of database reads. */
export function publicApiEnabled(): boolean {
  return process.env.RIVALHUB_PUBLIC_API_ENABLED !== "0";
}

export async function publicApiInstance() {
  const brand = await readSiteBrand();
  return {
    enabled: publicApiEnabled(),
    organizationName: brand.name,
    organizationShortName: brand.shortName,
    rivalHubVersion: version,
  };
}
