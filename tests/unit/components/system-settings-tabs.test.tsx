import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { SystemSettingsTabs } from "@/components/admin/settings/SystemSettingsTabs";

afterEach(() => {
  cleanup();
  push.mockClear();
});

it("switches tabs through the URL so the server re-renders the selected tab", () => {
  render(
    <SystemSettingsTabs
      defaultTab="overview"
      tabs={[
        { value: "overview", label: "概览与网站", content: <p>概览内容</p> },
        { value: "backup", label: "备份与更新", content: <p>备份内容</p> },
      ]}
    />,
  );

  expect(screen.getByText("概览内容")).toBeTruthy();
  fireEvent.mouseDown(screen.getByRole("tab", { name: "备份与更新" }));

  expect(push).toHaveBeenCalledWith("/admin/settings?tab=backup", { scroll: false });
  // The panel stays on the server-rendered tab until the new URL is rendered.
  expect(screen.getByText("概览内容")).toBeTruthy();
  expect(screen.queryByText("备份内容")).toBeNull();
});

it("renders the tab named by the URL and falls back for an unknown one", () => {
  const { rerender } = render(
    <SystemSettingsTabs
      defaultTab="backup"
      tabs={[
        { value: "overview", label: "概览与网站", content: <p>概览内容</p> },
        { value: "backup", label: "备份与更新", content: <p>备份内容</p> },
      ]}
    />,
  );
  expect(screen.getByText("备份内容")).toBeTruthy();

  rerender(
    <SystemSettingsTabs
      defaultTab="unknown"
      tabs={[
        { value: "overview", label: "概览与网站", content: <p>概览内容</p> },
        { value: "backup", label: "备份与更新", content: <p>备份内容</p> },
      ]}
    />,
  );
  expect(screen.getByText("概览内容")).toBeTruthy();
  expect(push).not.toHaveBeenCalled();
});
