import { expect, it, vi } from "vitest";

vi.mock("@/db/client", () => ({
  db: { select: () => ({ from: () => ({ where: async () => [{ value: 0 }] }) }) },
}));
vi.mock("@/lib/settings/service", () => ({
  readInstanceSettingsStatus: async () => ({ smtp: { configured: false }, tests: { smtp: null } }),
}));
vi.mock("@/lib/maintenance/protocol", () => ({
  readMaintenanceProtocol: () => ({ available: false, reason: "not_mounted" }),
}));

import { readSeasonReadiness, type SeasonReadinessSource } from "@/lib/seasons/readiness";

const season: SeasonReadinessSource = {
  id: "season-1",
  slug: "spring-2026",
  name: "春季赛",
  stagePlan: null,
  registrationOpensAt: null,
  registrationClosesAt: null,
  registrationConfig: null,
};

async function hrefs(source: SeasonReadinessSource): Promise<Record<string, string | null>> {
  const readiness = await readSeasonReadiness(source);
  return Object.fromEntries(readiness.items.map((item) => [item.key, item.href]));
}

it("points an empty season at the settings page sections that close each gap", async () => {
  const links = await hrefs({ ...season, name: "" });

  expect(links.identity).toBe("/admin/spring-2026/settings#basic");
  expect(links.registration).toBe("/admin/spring-2026/settings#lifecycle");
});

it("moves to the format and registration sections once the earlier facts exist", async () => {
  const links = await hrefs({
    ...season,
    registrationOpensAt: new Date("2026-01-01T00:00:00Z"),
    registrationClosesAt: new Date("2026-01-31T00:00:00Z"),
  });

  expect(links.identity).toBe("/admin/spring-2026/settings#format");
  expect(links.registration).toBe("/admin/spring-2026/settings#registration");
});
