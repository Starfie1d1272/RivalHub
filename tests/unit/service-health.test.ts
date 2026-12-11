import { describe, expect, it } from "vitest";
import { serviceHealth } from "@/lib/service-health/contract";
import type { SchedulerHealthView } from "@/lib/scheduler/admin";

const now = 1_800_000_000_000;
const job = {
  jobKey: "match-time-auto-award",
  label: "job",
  status: "normal",
  scheduledStartedAt: new Date(now).toISOString(),
  scheduledSucceededAt: new Date(now).toISOString(),
  businessTransitionAt: null,
  manualSucceededAt: null,
  failureAt: null,
} satisfies SchedulerHealthView;

describe("service health evidence", () => {
  it("distinguishes healthy, degraded and missing scheduler evidence", () => {
    expect(serviceHealth([job], now)[0].status).toBe("正常");
    expect(serviceHealth([{ ...job, status: "degraded" }], now)[0].status).toBe("需要关注");
    expect(serviceHealth([{ ...job, scheduledStartedAt: null }], now)[0].status).toBe("未核验");
    expect(serviceHealth([], now)[0].status).toBe("未核验");
    expect(serviceHealth(null, now)[0].status).toBe("未核验");
  });
  it("keeps the entries this page cannot verify unverified", () => {
    const items = serviceHealth([job], now);
    expect(items.map((item) => item.label)).toEqual(["定时任务", "完整性", "依赖与备份保障"]);
    expect(items.slice(1).every((item) => item.status === "未核验")).toBe(true);
    expect(JSON.stringify(items)).not.toMatch(/失败率|%|raw.?error|邮箱|电话/i);
  });
});
