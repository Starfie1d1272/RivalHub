import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  fetch: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  writeText: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));
vi.mock("@/actions/maintenance", () => ({
  requestBackupNow: vi.fn(),
  requestR2Test: vi.fn(),
  requestUpgrade: vi.fn(),
  saveAutoUpgradeWindow: vi.fn(),
  saveBackupPolicy: vi.fn(),
}));

import {
  BackupUpdateTab,
  type BackupUpdateTabProps,
} from "@/components/admin/settings/BackupUpdateTab";

const baseProps: BackupUpdateTabProps = {
  available: true,
  unavailableReason: null,
  notice: null,
  heartbeatAt: "2026-12-11T00:00:00Z",
  ageKeyFingerprint: null,
  backupPolicy: {
    enabled: true,
    schedule: "daily",
    localCopies: 7,
    retentionDays: 21,
    r2Configured: false,
    r2Bucket: null,
    r2AccountId: null,
  },
  lastBackup: null,
  upgradePolicy: { enabled: false, windowStart: "03:00", windowEnd: "05:00" },
  downloads: [],
  readiness: {
    ready: true,
    inProgressMatches: 0,
    activeVetoSessions: 0,
    upcomingMatches: 0,
    activeLiveSessions: 0,
  },
  release: {
    currentTag: "v2.30.1",
    manifestConfigured: true,
    manifestChecked: true,
    latestTag: "v2.30.2",
    latestImage: null,
    upgradeAvailable: true,
    autoUpgradeAllowed: true,
    autoUpgradeBlockReason: null,
    upgradeNotice: null,
  },
  estimatedR2Bytes: null,
};

function statusResponse(overrides: Record<string, unknown> = {}) {
  return {
    available: true,
    notice: null,
    downloads: [],
    lastBackup: null,
    backupPolicy: baseProps.backupPolicy,
    currentJob: null,
    lastResult: null,
    request: null,
    ...overrides,
  };
}

const failedUpgradeResult = {
  requestId: "req-failed",
  action: "upgrade",
  ok: false,
  status: "failed",
  trigger: "auto",
  phase: "preflight",
  siteState: "unchanged",
  summary: "有进行中或即将开始的比赛、BP 或直播，更新已暂缓，请等待比赛结束后再试。",
  rawDetail: "phase=preflight exit=1 upgrade deferred",
  finishedAt: "2026-12-11T03:00:00Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetch.mockResolvedValue({ ok: true, json: async () => statusResponse() });
  vi.stubGlobal("fetch", mocks.fetch);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: mocks.writeText },
    configurable: true,
  });
  mocks.writeText.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function renderTab(props: Partial<BackupUpdateTabProps> = {}) {
  render(<BackupUpdateTab {...baseProps} {...props} />);
  await act(async () => {});
}

it("restores an in-flight host job once on mount and keeps polling it", async () => {
  mocks.fetch.mockResolvedValue({
    ok: true,
    json: async () =>
      statusResponse({
        currentJob: { requestId: "req-run", action: "upgrade", phase: "draining" },
      }),
  });
  await renderTab();

  expect(mocks.fetch).toHaveBeenCalledTimes(1);
  expect(mocks.fetch).toHaveBeenCalledWith("/api/admin/settings/maintenance", {
    cache: "no-store",
  });
  expect(screen.getByText("版本更新")).toBeTruthy();
  expect(screen.getByText("执行中")).toBeTruthy();
});

it("shows the latest automatic upgrade result with site state and collapsed technical details", async () => {
  mocks.fetch.mockResolvedValue({
    ok: true,
    json: async () => statusResponse({ lastResult: failedUpgradeResult }),
  });
  await renderTab();

  expect(screen.getByText("最近一次维护结果")).toBeTruthy();
  // One pill on the result card plus the auto-upgrade settings heading.
  expect(screen.getAllByText("低峰自动更新")).toHaveLength(2);
  expect(screen.getByText(failedUpgradeResult.summary)).toBeTruthy();
  expect(screen.getByText("本次操作结束时网站状态：网站正常运行，未受本次维护影响。")).toBeTruthy();

  const details = document.querySelector("details");
  expect(details).not.toBeNull();
  expect(details!.open).toBe(false);

  fireEvent.click(screen.getByText("复制技术详情"));
  await act(async () => {});
  expect(mocks.writeText).toHaveBeenCalledTimes(1);
  const copied = mocks.writeText.mock.calls[0][0] as string;
  expect(copied).toContain("phase=preflight exit=1 upgrade deferred");
  expect(copied).toContain("req-failed");
  expect(mocks.toastSuccess).toHaveBeenCalled();
});

it("reports a failed tracked upgrade with the host summary and real site state", async () => {
  mocks.fetch.mockResolvedValue({
    ok: true,
    json: async () =>
      statusResponse({
        currentJob: { requestId: "req-failed", action: "upgrade", phase: "starting" },
        lastResult: { ...failedUpgradeResult, trigger: "manual", siteState: "maintenance" },
      }),
  });
  await renderTab();

  expect(screen.getByText("失败")).toBeTruthy();
  expect(screen.getByText(failedUpgradeResult.summary)).toBeTruthy();
  expect(
    screen.getByText(
      "本次操作结束时网站状态：网站仍处于维护停机状态，请按技术详情或服务器提示处理。",
    ),
  ).toBeTruthy();
  expect(
    screen.queryByText("维护组件报告这次请求失败。请根据上面的原因处理后重新提交。"),
  ).toBeNull();
  // The matching result belongs to the tracked card, not a second result card.
  expect(screen.queryByText("最近一次维护结果")).toBeNull();
});

it("never attributes another request's result to the tracked task", async () => {
  mocks.fetch.mockResolvedValue({
    ok: true,
    json: async () =>
      statusResponse({
        currentJob: { requestId: "req-backup", action: "backup_now", phase: "running" },
        lastResult: failedUpgradeResult,
      }),
  });
  await renderTab();

  expect(screen.getByText("立即备份")).toBeTruthy();
  expect(screen.getByText("执行中")).toBeTruthy();
  expect(screen.getByText("最近一次维护结果")).toBeTruthy();
  expect(screen.getAllByText(failedUpgradeResult.summary)).toHaveLength(1);
});

it("skips the recovery request entirely when the worker is unavailable", async () => {
  await renderTab({ available: false });
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it("shows only the summary for a succeeded upgrade, without a site-state line", async () => {
  mocks.fetch.mockResolvedValue({
    ok: true,
    json: async () =>
      statusResponse({
        lastResult: {
          ...failedUpgradeResult,
          ok: true,
          status: "succeeded",
          siteState: "unchanged",
          summary: "升级完成：v2.30.1 → v2.30.2，网站已恢复正常运行。",
        },
      }),
  });
  await renderTab();

  expect(screen.getByText("已完成")).toBeTruthy();
  expect(screen.queryByText(/本次操作结束时网站状态/)).toBeNull();
  expect(screen.queryByText(/未受本次维护影响/)).toBeNull();
});

it("ends tracking when the host no longer knows the request", async () => {
  vi.useFakeTimers();
  try {
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: async () =>
        statusResponse({
          currentJob: { requestId: "req-run", action: "upgrade", phase: "draining" },
        }),
    });
    await renderTab();
    expect(screen.getByText("执行中")).toBeTruthy();

    // The request file was consumed without a job or result: request is null.
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: async () => statusResponse({ lastResult: failedUpgradeResult }),
    });
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.queryByText("执行中")).toBeNull();
    expect(screen.getByText("最近一次维护结果")).toBeTruthy();
    expect(screen.getByText("立即更新")).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});
