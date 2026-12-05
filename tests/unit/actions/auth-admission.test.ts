import bcrypt from "bcryptjs";
import { afterEach, expect, it, vi } from "vitest";
import { admitAuthRequest, reserveAuthEmailDelivery } from "@/lib/auth/admission";
import { hashNewPassword, verifyPassword } from "@/lib/auth/password";

const incoming = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => incoming.headers }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("shares the normalized email quota across IPs and trusts only the Caddy header for the source quota", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(1_800_000_000_000);
  vi.stubEnv("RIVALHUB_TRUST_CADDY_CLIENT_IP", "1");
  incoming.headers.set("x-rivalhub-client-ip", "192.0.2.1");
  for (let i = 0; i < 20; i++) await admitAuthRequest("  Player@Example.test ");
  incoming.headers.set("x-rivalhub-client-ip", "192.0.2.2");
  await expect(admitAuthRequest("player@example.test")).rejects.toMatchObject({
    code: "AUTH_RATE_LIMITED",
  });

  for (let i = 0; i < 120; i++) {
    incoming.headers.set("x-forwarded-for", `198.51.100.${i + 1}`);
    await admitAuthRequest(`player${i}@example.test`);
  }
  await expect(admitAuthRequest("another@example.test")).rejects.toMatchObject({
    code: "AUTH_RATE_LIMITED",
  });
  vi.advanceTimersByTime(60_000);
  await expect(admitAuthRequest("player@example.test")).resolves.toBeUndefined();
});

it("rejects bcrypt work immediately at capacity and frees slots even when work fails", async () => {
  const work = Promise.withResolvers<string>();
  const hash = vi.spyOn(bcrypt, "hash").mockImplementation(() => work.promise);
  const compare = vi.spyOn(bcrypt, "compare").mockImplementation(async () => false);
  const results = Promise.allSettled(
    Array.from({ length: 6 }, () => hashNewPassword("Strong!Password1")),
  );
  await expect(verifyPassword("Strong!Password1", null)).rejects.toMatchObject({
    code: "AUTH_RATE_LIMITED",
  });
  expect(hash).toHaveBeenCalledTimes(6);
  expect(compare).not.toHaveBeenCalled();
  work.reject(new Error("bcrypt failed"));
  expect((await results).every((result) => result.status === "rejected")).toBe(true);
  await expect(verifyPassword("Strong!Password1", null)).resolves.toBe(false);
});

it("exhausts the instance mail budget until the next hour", () => {
  vi.useFakeTimers();
  vi.setSystemTime(1_800_000_000_000);
  for (let i = 0; i < 120; i++) expect(reserveAuthEmailDelivery()).toBe(true);
  expect(reserveAuthEmailDelivery()).toBe(false);
  vi.advanceTimersByTime(3_600_000);
  expect(reserveAuthEmailDelivery()).toBe(true);
});
