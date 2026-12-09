import { expect, it } from "vitest";
import { readPublicRuntimeConfig, requireApplicationOrigin } from "@/lib/runtime/public-config";

it("reads only the current instance's allowlisted public configuration", () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "test",
    NEXT_PUBLIC_APP_URL: "https://events.example/",
    SMTP_HOST: "smtp.example",
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: " fixture ",
    NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS: "75",
    SMTP_PASS: "smtp_secret_fixture",
  };
  expect(readPublicRuntimeConfig(env)).toEqual({
    appOrigin: "https://events.example",
    turnstileSiteKey: "fixture",
    authEmailResendCooldownSeconds: 75,
  });
  expect(
    readPublicRuntimeConfig({
      ...env,
      NEXT_PUBLIC_APP_URL: "https://other.example",
      NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS: "-1",
    }),
  ).toMatchObject({ appOrigin: "https://other.example", authEmailResendCooldownSeconds: 60 });
});

it("projects the effective Turnstile site key instead of the build-time variable", () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "test",
    NEXT_PUBLIC_APP_URL: "https://events.example",
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: "stale-build-value",
  };
  expect(readPublicRuntimeConfig(env, "stored-site-key").turnstileSiteKey).toBe("stored-site-key");
  expect(readPublicRuntimeConfig(env, "").turnstileSiteKey).toBe("");
});

it("resolves one canonical site origin and rejects anything that is not one", () => {
  expect(
    requireApplicationOrigin({ NODE_ENV: "test", NEXT_PUBLIC_APP_URL: "https://events.example/" }),
  ).toBe("https://events.example");
  expect(
    requireApplicationOrigin({ NODE_ENV: "test", NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000" }),
  ).toBe("http://127.0.0.1:3000");

  const invalid: (string | undefined)[] = [
    undefined,
    "",
    "events.example",
    "http://events.example",
    "https://user:secret@events.example",
    "https://events.example/setup",
    "https://events.example/?token=abc",
    "https://events.example/#hash",
  ];
  for (const value of invalid) {
    expect(() =>
      requireApplicationOrigin({ NODE_ENV: "test", NEXT_PUBLIC_APP_URL: value }),
    ).toThrow();
  }
});
