import "server-only";
import { APP_BRAND } from "@/lib/branding";
import { version } from "../../../package.json";

export function publicApiInstance() {
  // Instance settings will supply these values when the self-hosted settings owner lands.
  return {
    enabled: process.env.RIVALHUB_PUBLIC_API_ENABLED !== "0",
    organizationName: process.env.RIVALHUB_ORGANIZATION_NAME?.trim() || APP_BRAND.name,
    organizationShortName: process.env.RIVALHUB_ORGANIZATION_SHORT_NAME?.trim() || APP_BRAND.name,
    rivalHubVersion: version,
  };
}
