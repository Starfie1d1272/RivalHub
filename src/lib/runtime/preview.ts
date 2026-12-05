import { OFFICIAL_PREVIEW } from "./official-deployment-profile.mjs";

// Pure environment contract shared by the server-only facade and Node DB adapter.
export const PREVIEW_PROJECT_REF = OFFICIAL_PREVIEW.projectRef;

export function isPreview(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.VERCEL_ENV === "preview";
}

export function assertPreviewDatabaseUrl(
  value: string,
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (!isPreview(env)) return;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Preview DATABASE_URL 格式无效。");
  }
  if (
    (url.protocol !== "postgres:" && url.protocol !== "postgresql:") ||
    url.hostname !== OFFICIAL_PREVIEW.poolerHost ||
    url.port !== OFFICIAL_PREVIEW.poolerPort ||
    url.pathname !== "/postgres" ||
    decodeURIComponent(url.username) !== `postgres.${PREVIEW_PROJECT_REF}` ||
    !url.password ||
    url.searchParams.get("pgbouncer") !== "true"
  ) {
    throw new Error("Preview DATABASE_URL 必须使用固定 rivalhub-dev Transaction Pooler。");
  }
}
