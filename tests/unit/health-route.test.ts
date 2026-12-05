import { afterEach, expect, it, vi } from "vitest";

const postgres = vi.hoisted(() => ({
  configure: vi.fn(),
  connect: vi.fn(),
  query: vi.fn(),
  end: vi.fn(),
}));

vi.mock("next/server", () => ({ connection: async () => {} }));

vi.mock("pg", () => ({
  Client: class {
    constructor(options: unknown) {
      postgres.configure(options);
    }
    on() {}
    connect = postgres.connect;
    query = postgres.query;
    end = postgres.end;
  },
}));

import { GET } from "@/app/api/health/route";

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

it("answers 503 with no-store when PostgreSQL is unreachable and recovers on the next probe", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://rivalhub@localhost/rivalhub");
  postgres.connect.mockRejectedValueOnce(new Error("ECONNREFUSED"));
  const failure = await GET();
  expect(failure.status).toBe(503);
  expect(failure.headers.get("cache-control")).toBe("no-store");
  expect(await failure.json()).toEqual({ ok: false });
  expect(postgres.query).not.toHaveBeenCalled();
  expect(postgres.end).toHaveBeenCalledOnce();

  const recovered = await GET();
  expect(recovered.status).toBe(200);
  expect(await recovered.json()).toEqual({ ok: true });
  expect(postgres.query).toHaveBeenCalledWith("SELECT 1");
  expect(postgres.configure).toHaveBeenCalledWith(
    expect.objectContaining({
      connectionTimeoutMillis: 2_000,
      statement_timeout: 2_000,
      query_timeout: 2_000,
    }),
  );
});

it("closes the connection on query failure and shares concurrent probes", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://rivalhub@localhost/rivalhub");
  postgres.query.mockRejectedValueOnce(new Error("statement timeout"));
  const responses = await Promise.all([GET(), GET()]);
  expect(responses.map((response) => response.status)).toEqual([503, 503]);
  expect(postgres.query).toHaveBeenCalledOnce();
  expect(postgres.end).toHaveBeenCalledOnce();
});
