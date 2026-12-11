import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { PredictionErrorBoundary } from "@/components/predictions/PredictionErrorBoundary";
it("hides raw render failure text and allows explicit retry", async () => {
  const user = userEvent.setup();
  let fail = true;
  const error = new Error("private payload must remain hidden");
  function Content() {
    if (fail) throw error;
    return <p>预测已恢复</p>;
  }
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    render(
      <PredictionErrorBoundary>
        <Content />
      </PredictionErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.queryByText(error.message)).toBeNull();
    fail = false;
    await user.click(screen.getByRole("button", { name: "重试预测" }));
    expect(screen.getByText("预测已恢复")).toBeVisible();
  } finally {
    log.mockRestore();
  }
});
