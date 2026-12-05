import { connection } from "next/server";
import { Client } from "pg";
import { postgresConnection } from "@/db/postgres-connection";

let inFlight: Promise<boolean> | undefined;

async function probeDatabase() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return false;
  const client = new Client({
    ...postgresConnection(url),
    connectionTimeoutMillis: 2_000,
    statement_timeout: 2_000,
    query_timeout: 2_000,
  });
  // A connection error between queries must not become an uncaught process error.
  client.on("error", () => {});
  try {
    await client.connect();
    await client.query("SELECT 1");
    return true;
  } finally {
    await client.end();
  }
}

export async function GET(): Promise<Response> {
  await connection();
  inFlight ??= probeDatabase()
    .catch(() => false)
    .finally(() => {
      inFlight = undefined;
    });
  const ok = await inFlight;
  return Response.json(
    { ok },
    {
      status: ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
