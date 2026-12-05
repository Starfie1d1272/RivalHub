import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

it.each([
  "db.example.supabase.co",
  "aws-1-ap-northeast-1.pooler.supabase.com",
  "DB.EXAMPLE.SUPABASE.CO.",
])("rejects the Supabase target %s before running the migration", (hostname) => {
  const result = spawnSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "scripts/db/migrate-stored-assets.ts",
      "--apply",
    ],
    {
      env: {
        ...process.env,
        DATABASE_URL: `postgresql://fixture:synthetic-password@${hostname}:5432/postgres`,
        RIVALHUB_ASSET_SOURCE_URL: "",
        RIVALHUB_ASSET_SOURCE_SECRET_KEY: "",
      },
      encoding: "utf8",
      timeout: 4_000,
    },
  );
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Asset migration target cannot be a hosted Supabase database.");
  expect(result.stderr).not.toContain("synthetic-password");
});
