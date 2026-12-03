import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// A cross-layer test is needed here: separately mocked action/component tests
// missed actionError replacing the fence's recovery guidance with refresh copy.
// Real form -> action -> password owner -> actionError -> UI; only external
// Auth, DB transaction and cookie boundaries are stubbed. PG owns fence locks.
const mocks = vi.hoisted(() => ({
  begin: vi.fn(), finish: vi.fn(), audit: vi.fn(), update: vi.fn(), destroy: vi.fn(), signIn: vi.fn(), createSession: vi.fn(),
  replace: vi.fn(), refresh: vi.fn(), toastError: vi.fn(), toastSuccess: vi.fn(),
}));
vi.mock("@/db/client", () => ({ db: {
  transaction: async (run: (tx: unknown) => unknown) => run("tx"),
  select: () => ({ from: () => ({ innerJoin: () => ({ where: () => ({ limit: async () => [{ userId: "canonical" }] }) }) }) }),
  query: { users: { findFirst: async () => ({ authId: "auth-subject" }) } },
} }));
vi.mock("@/lib/auth/session-registry", () => ({
  beginAuthentication: async () => "2026-11-09 01:00:00.000123+00",
  assertAuthenticationFence: async () => {},
  beginPasswordMutationInTx: mocks.begin,
  finishPasswordMutationInTx: mocks.finish,
}));
vi.mock("@/lib/audit/write", () => ({ writeAuditInTx: mocks.audit }));
vi.mock("@/lib/auth/session", () => {
  const session = { userId: "canonical", email: "fixture@local.test" };
  return { requireAuth: async () => session, getUserSession: async () => session, destroyUserSession: mocks.destroy, createUserSession: mocks.createSession };
});
vi.mock("@/lib/auth/supabase-server", () => ({
  createPublicAuthClient: () => ({ auth: {
    getUser: async () => ({ data: { user: { id: "auth-subject", email: "fixture@local.test", email_confirmed_at: "2026-11-08" } }, error: null }),
    signInWithPassword: mocks.signIn,
  } }),
  createServiceClient: () => ({ auth: { admin: { updateUserById: mocks.update } } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess } }));
vi.mock("@/lib/auth/password-recovery-intent", () => ({
  createPasswordRecoveryUrl: async (email: string) => {
    const url = new URL("/reset-password", process.env.NEXT_PUBLIC_APP_URL);
    url.searchParams.set("token", Buffer.from(JSON.stringify({ email, startedAt: "2026-11-09 01:00:00.000123+00" })).toString("base64url"));
    return url.toString();
  },
  readPasswordRecoveryIntent: async (token: string) => JSON.parse(Buffer.from(token, "base64url").toString("utf8")),
}));
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { ChangePasswordForm } from "@/components/settings/ChangePasswordForm";
import { PasswordMutationError } from "@/lib/auth/password-error";
import { createPasswordRecoveryUrl } from "@/lib/auth/password-recovery-intent";

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubEnv("ADMIN_SESSION_SECRET", "local-only-recovery-test-seal-secret");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://127.0.0.1:3037");
  const link = new URL(await createPasswordRecoveryUrl("fixture@local.test"));
  window.history.replaceState(null, "", `${link.pathname}${link.search}#access_token=fixture&type=recovery`);
  mocks.begin.mockResolvedValue("mutation-id");
  mocks.signIn.mockResolvedValue({ data: { user: { id: "auth-subject" } }, error: null });
});
afterEach(() => vi.unstubAllEnvs());

describe("password unknown outcome reaches the real UI", () => {
  it("definite rejection finishes the fence and offers re-login without claiming success", async () => {
    const write = vi.spyOn(process.stdout, "write").mockReturnValue(true);
    mocks.update.mockResolvedValue({ error: { status: 422, code: "weak_password", message: "raw-private-body" } });
    const user = userEvent.setup();
    render(<ResetPasswordForm />);
    await user.type(await screen.findByLabelText("新密码"), "Recovered-Password7!");
    await user.type(screen.getByLabelText("确认新密码"), "Recovered-Password7!");
    await user.click(screen.getByRole("button", { name: "设置新密码" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("重新登录后重试");
    expect(mocks.finish).toHaveBeenCalledOnce();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(JSON.parse(String(write.mock.calls[0][0]))).toMatchObject({ errorClass: "expected", safeContext: { outcome: "rejected", httpStatus: 422 } });
    expect(JSON.stringify(write.mock.calls)).not.toContain("raw-private-body");
    write.mockRestore();
  });
  // Protect actionError -> form guidance and disabled resubmission for final
  // DB failures; unit/PG tests own classification and durable state matrices.
  it.each(["reset", "change", "reload"])("%s retains finalization/pending guidance", async (flow) => {
    const write = vi.spyOn(flow === "reload" ? process.stdout : process.stderr, "write").mockReturnValue(true);
    mocks.update.mockResolvedValue({ error: null });
    if (flow === "reload") mocks.begin.mockRejectedValueOnce(new PasswordMutationError("pending", undefined));
    else mocks.finish.mockRejectedValueOnce(Object.assign(new Error("raw-private-body Recovered-Password7!"), { code: "40001" }));
    const user = userEvent.setup();
    render(flow === "change" ? <ChangePasswordForm /> : <ResetPasswordForm />);
    if (flow === "change") await user.type(screen.getByLabelText("原密码"), "Original-Password8!");
    await user.type(await screen.findByLabelText("新密码"), "Recovered-Password7!");
    await user.type(screen.getByLabelText("确认新密码"), "Recovered-Password7!");
    const submit = screen.getByRole("button", { name: flow === "change" ? "更新密码" : "设置新密码" });
    await user.click(submit);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(flow === "reload" ? "此前密码操作仍待核查" : "账号服务已确认密码更新成功");
    expect(alert).toHaveTextContent("停止提交");
    expect(alert).toHaveTextContent("平台管理员");
    expect(alert).not.toHaveTextContent("刷新确认操作结果");
    expect(submit).toBeDisabled();
    await user.click(submit);
    expect(mocks.update).toHaveBeenCalledTimes(flow === "reload" ? 0 : 1);
    expect(mocks.destroy).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
    const log = JSON.parse(String(write.mock.calls[0][0]));
    expect(log).toMatchObject({ retryable: false, safeContext: { outcome: flow === "reload" ? "pending" : "finalization_unknown" } });
    if (flow !== "reload") expect(log).toMatchObject({ errorClass: "database", safeContext: { phase: "finalize", stage: "succeeded" }, exception: { code: "40001" } });
    expect(alert).toHaveTextContent(log.requestId);
    expect(JSON.stringify([log, alert.textContent])).not.toMatch(/raw-private-body|Recovered-Password7!/);
    write.mockRestore();
  });
});
