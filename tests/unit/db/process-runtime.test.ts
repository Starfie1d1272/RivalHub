import { expect, it, vi } from "vitest";
import { postgresConnection } from "@/db/postgres-connection";

it("uses plaintext only for loopback or an explicitly configured Compose database", () => {
  expect(postgresConnection("postgresql://app@127.0.0.1/db").ssl).toBe(false);
  expect(postgresConnection("postgresql://app@[::1]/db?sslmode=disable").ssl).toBe(false);
  expect(postgresConnection("postgresql://app@postgres/db?sslmode=disable")).toEqual({
    connectionString: "postgresql://app@postgres/db",
    ssl: false,
  });
  expect(postgresConnection("postgresql://app@postgres/db").ssl).toMatchObject({
    rejectUnauthorized: true,
    servername: "postgres",
  });
  expect(() => postgresConnection("postgresql://app@10.0.0.2/db?sslmode=disable")).toThrow();
});

it("requires verified remote TLS and rejects overrides before pg parses the URL", () => {
  const { connectionString, ssl } = postgresConnection(
    "postgresql://app@db.example.test/rivalhub?sslmode=require",
  );
  expect(connectionString).toBe("postgresql://app@db.example.test/rivalhub");
  expect(ssl).toMatchObject({
    rejectUnauthorized: true,
    servername: "db.example.test",
    minVersion: "TLSv1.2",
  });
  if (!ssl) throw new Error("Missing TLS configuration");
  const certificate = { subjectaltname: "DNS:db.example.test" } as Parameters<
    typeof ssl.checkServerIdentity
  >[1];
  expect(ssl.checkServerIdentity("driver-default", certificate)).toBeUndefined();
  expect(
    ssl.checkServerIdentity("driver-default", {
      ...certificate,
      subjectaltname: "DNS:other.example.test",
    }),
  ).toMatchObject({ code: "ERR_TLS_CERT_ALTNAME_INVALID" });
  for (const query of [
    "sslmode=disable",
    "sslmode=no-verify",
    "sslmode=verify-ca",
    "sslmode=verify-full&sslmode=disable",
    "ssl=0",
    "sslrootcert=custom.pem",
    "uselibpqcompat=true",
    "host=unexpected",
  ]) {
    expect(() => postgresConnection(`postgresql://app@db.example.test/db?${query}`)).toThrow();
  }
});

it("shares one lazy pool and one idle error listener across module graphs", async () => {
  vi.stubEnv("DATABASE_URL", "postgresql://fixture@127.0.0.1:5432/fixture");
  const a = await import("@/db/client-runtime");
  try {
    vi.resetModules();
    const b = await import("@/db/client-runtime");
    expect(a.getDatabasePoolSnapshot()).toBeNull();
    const pool = Reflect.get(a.db, "$client");
    expect(Reflect.get(b.db, "$client")).toBe(pool);
    expect(pool.listenerCount("error")).toBe(1);
    expect(b.getDatabasePoolSnapshot()).toEqual(a.getDatabasePoolSnapshot());
    await Promise.all([a.closeDatabasePool(), b.closeDatabasePool()]);
    expect(b.getDatabasePoolSnapshot()).toBeNull();
  } finally {
    await a.closeDatabasePool();
    vi.unstubAllEnvs();
  }
});
