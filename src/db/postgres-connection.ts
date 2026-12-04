import { isIP } from "node:net";
import { checkServerIdentity, getCACertificates } from "node:tls";
import { SUPABASE_DATABASE_CA } from "./supabase-ca";

const loopback = new Set(["localhost", "127.0.0.1", "::1"]);
const tlsOverrides = [
  "host",
  "ssl",
  "sslcert",
  "sslkey",
  "sslrootcert",
  "sslpassword",
  "uselibpqcompat",
  "sslnegotiation",
];

/** Shared TLS policy for Node runtime and PostgreSQL tooling. */
export function postgresConnection(databaseUrl: string) {
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error("Invalid PostgreSQL URL.");
  }
  const host = url.hostname.replace(/^\[(.+)\]$/, "$1").toLowerCase();
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !host ||
    host.includes("%") ||
    url.hash
  )
    throw new Error("Invalid PostgreSQL URL.");
  if (
    tlsOverrides.some((key) => url.searchParams.has(key)) ||
    url.searchParams.getAll("sslmode").length > 1
  )
    throw new Error("PostgreSQL URL cannot override the host or TLS configuration.");

  const mode = url.searchParams.get("sslmode");
  const local = loopback.has(host);
  const plaintext = mode === "disable" ? local || host === "postgres" : mode === null && local;
  if (!plaintext && mode !== null && mode !== "verify-full" && mode !== "require")
    throw new Error("PostgreSQL SSL mode conflicts with the canonical TLS contract.");

  // URL SSL parameters take precedence over pg's explicit options.
  url.searchParams.delete("sslmode");
  const connectionString = url.toString();
  if (plaintext) return { connectionString, ssl: false as const };
  return {
    connectionString,
    ssl: {
      rejectUnauthorized: true as const,
      ca: [...getCACertificates("default"), SUPABASE_DATABASE_CA],
      servername: isIP(host) ? undefined : host,
      checkServerIdentity: (
        _name: string,
        certificate: Parameters<typeof checkServerIdentity>[1],
      ) => checkServerIdentity(host, certificate),
      minVersion: "TLSv1.2" as const,
    },
  };
}
