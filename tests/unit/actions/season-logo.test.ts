import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  select: vi.fn(),
  transaction: vi.fn(),
  replace: vi.fn(),
  tags: vi.fn(),
  path: vi.fn(),
}));
vi.mock("@/db/client", () => ({ db: { select: mocks.select, transaction: mocks.transaction } }));
vi.mock("@/lib/auth/session", () => ({ requireAdmin: mocks.admin, auditActorId: () => "actor" }));
vi.mock("@/lib/season-public-info/commands", async (original) => ({
  ...(await original<typeof import("@/lib/season-public-info/commands")>()),
  replaceSeasonLogoInTx: mocks.replace,
}));
vi.mock("@/lib/revalidation", () => ({
  updatePublicSeasonTags: mocks.tags,
  updatePublicSeasonInfoTag: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.path }));
vi.mock("@/lib/observability/server", () => ({ logEvent: vi.fn(), captureException: vi.fn() }));
import { uploadSeasonLogo } from "@/actions/season-public-info";

const id = "11111111-1111-4111-8111-111111111111";
const logoUrl = `/api/assets/${id}/${"a".repeat(64)}`;
function form(file: File) {
  const data = new FormData();
  data.set("file", file);
  return data;
}
const image = () =>
  form(
    new File([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)], "logo.png", { type: "image/png" }),
  );
describe("event logo action boundary", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.admin.mockResolvedValue({ role: "season_admin", seasonIds: [id] });
    mocks.select.mockReturnValue({
      from: () => ({ where: () => ({ limit: async () => [{ slug: "event" }] }) }),
    });
    mocks.transaction.mockImplementation((work) => work({}));
    mocks.replace.mockResolvedValue({ slug: "event", logoUrl });
  });
  it("writes a validated immutable version within the transaction and returns its versioned path", async () => {
    await expect(uploadSeasonLogo(id, image())).resolves.toMatchObject({
      success: true,
      data: { logoUrl },
    });
    expect(mocks.replace).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      id,
      expect.objectContaining({
        kind: "season-public-assets",
        visibility: "immutable",
        contentType: "image/png",
        contentHash: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
    );
  });
  it("rejects cross-event admins and unauthenticated callers before persisting assets", async () => {
    mocks.replace.mockRejectedValueOnce(new Error("forbidden"));
    mocks.admin.mockResolvedValue({ role: "season_admin", seasonIds: [] });
    expect((await uploadSeasonLogo(id, image())).success).toBe(false);
    mocks.admin.mockRejectedValue(new Error("unauthorized"));
    expect((await uploadSeasonLogo(id, image())).success).toBe(false);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.tags).not.toHaveBeenCalled();
  });
});
