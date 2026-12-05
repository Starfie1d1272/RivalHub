import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

const confirm = vi.hoisted(() => vi.fn());
vi.mock("@/actions/auth-confirmation", () => ({ confirmEmailVerification: confirm }));
vi.mock("@/db/client", () => ({ db: {} }));
vi.mock("@/lib/auth/session", () => ({ getUserSession: vi.fn() }));
vi.mock("@/lib/identity/linking", () => ({ assertSecondaryEmailLinkReady: vi.fn() }));
vi.mock("@/components/auth/SecondaryIdentityConfirmationForm", () => ({
  SecondaryIdentityConfirmationForm: () => null,
}));
vi.mock("@/lib/telemetry/client", async (original) => ({
  ...(await original<typeof import("@/lib/telemetry/client")>()),
  observeAction: (_name: string, action: unknown) => action,
}));

import ConfirmationPage from "@/app/auth/confirmation/page";

it.each(["signup", "reverify"] as const)(
  "renders a %s GET without consuming the token",
  async (flow) => {
    confirm.mockReset();
    confirm.mockResolvedValue({ success: false, error: { message: "链接已使用" } });
    const token = "A".repeat(43);
    render(await ConfirmationPage({ searchParams: Promise.resolve({ flow, token }) }));
    expect(confirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "确认邮箱" }));
    expect(confirm).toHaveBeenCalledExactlyOnceWith(flow, token, undefined);
  },
);
