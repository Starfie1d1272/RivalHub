import { expect, it, vi } from "vitest";
import { readPublicRuntimeConfig } from "@/lib/runtime/public-config";
import { competitionEntries, seasons, teams } from "@/db/schema";

it("reads only the current instance's allowlisted public configuration", () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "test",
    NEXT_PUBLIC_APP_URL: "https://events.example/",
    NEXT_PUBLIC_SUPABASE_URL: "https://assets.example/",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: " fixture ",
    NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS: "75",
    SUPABASE_SECRET_KEY: "sb_secret_fixture",
  };
  expect(readPublicRuntimeConfig(env)).toEqual({
    appOrigin: "https://events.example",
    supabaseUrl: "https://assets.example",
    supabasePublishableKey: "sb_publishable_fixture",
    turnstileSiteKey: "fixture",
    authEmailResendCooldownSeconds: 75,
  });
  expect(readPublicRuntimeConfig({
    ...env,
    NEXT_PUBLIC_APP_URL: "https://other.example",
    NEXT_PUBLIC_AUTH_EMAIL_RESEND_COOLDOWN_SECONDS: "-1",
  })).toMatchObject({ appOrigin: "https://other.example", authEmailResendCooldownSeconds: 60 });
  expect(() => readPublicRuntimeConfig({
    ...env,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: env.SUPABASE_SECRET_KEY,
  })).toThrow("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
});

it("stores owned logos without an origin and resolves them at read time", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://assets.example");
  try {
    const original = "https://assets.example/storage/v1/object/public/team-logos/a%20b.png";
    const identity = "storage://public/team-logos/a%20b.png";
    const external = "https://external.example/logo.png";
    for (const column of [teams.logoUrl, competitionEntries.logoUrl, seasons.logoUrl]) {
      expect(column.mapToDriverValue(original)).toBe(identity);
      expect(column.mapFromDriverValue(identity)).toBe(original);
      expect(column.mapFromDriverValue(original)).toBe(original);
      expect(column.mapToDriverValue(external)).toBe(external);
      expect(() => column.mapToDriverValue("storage://public/education-evidence/private")).toThrow();
      expect(() => column.mapToDriverValue(
        "https://assets.example/storage/v1/object/sign/education-evidence/private?token=fixture",
      )).toThrow();
    }
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://different.example");
    expect(teams.logoUrl.mapFromDriverValue(identity)).toBe(original.replace("assets.example", "different.example"));
  } finally {
    vi.unstubAllEnvs();
  }
});
