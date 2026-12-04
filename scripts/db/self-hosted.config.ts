import type { Config } from "drizzle-kit";

const password = process.env.RIVALHUB_DB_PASSWORD;
if (!password || !/^[a-f\d]{64}$/i.test(password)) {
  throw new Error("RIVALHUB_DB_PASSWORD must be 64 hex characters.");
}

/** Explicit one-off migration target on the Compose database network. */
export default {
  dialect: "postgresql",
  dbCredentials: { url: `postgres://rivalhub:${password}@postgres:5432/rivalhub?sslmode=disable` },
} satisfies Config;
