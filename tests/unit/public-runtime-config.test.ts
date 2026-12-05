import { expect, it } from "vitest";
import { readPublicRuntimeConfig } from "@/lib/runtime/public-config";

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
