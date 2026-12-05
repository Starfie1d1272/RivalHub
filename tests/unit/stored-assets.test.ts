import { beforeEach, expect, it, vi } from "vitest";
import { AppError, ErrorCode } from "@/lib/errors";
import { prepareStoredImage } from "@/lib/assets/image";
import { publicAssetPath } from "@/lib/assets-reference";
import { GET as publicGet } from "@/app/api/assets/[assetId]/[contentHash]/route";
import { GET as evidenceGet } from "@/app/admin/education-verifications/[id]/evidence/route";

const mocks = vi.hoisted(() => ({ readPublic: vi.fn(), viewer: vi.fn(), readEvidence: vi.fn() }));
vi.mock("@/lib/assets/storage", () => ({ readPublicStoredAsset: mocks.readPublic }));
vi.mock("@/lib/auth/session", () => ({ getCurrentUserAuthorization: mocks.viewer }));
vi.mock("@/lib/education/evidence-access", () => ({
  readManualEducationEvidence: mocks.readEvidence,
}));
vi.mock("@/lib/observability/route", () => ({
  withRouteObservability: (_request: Request, _path: string, run: () => unknown) => run(),
}));

const id = "40000000-0000-4000-8000-000000000001";
const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const image = prepareStoredImage("team-logos", "immutable", bytes, "image/png");
const request = new Request(`http://localhost${publicAssetPath(id, image.contentHash)}`);

function readPublic(contentHash = image.contentHash) {
  return publicGet(request, { params: Promise.resolve({ assetId: id, contentHash }) });
}

beforeEach(() => vi.resetAllMocks());

it("accepts only image signatures and bounds sizes before persistence", () => {
  expect(image.contentHash).toMatch(/^[a-f0-9]{64}$/);
  expect(() =>
    prepareStoredImage("team-logos", "immutable", Buffer.from("<svg/>"), "image/png"),
  ).toThrow();
  expect(() =>
    prepareStoredImage(
      "team-logos",
      "immutable",
      Buffer.concat([bytes, Buffer.alloc(1_048_576)]),
      "image/png",
    ),
  ).toThrow();
});

it("looks up the exact version and applies visibility-specific caching", async () => {
  mocks.readPublic.mockImplementation((_id, hash) => (hash === image.contentHash ? image : null));
  expect((await readPublic("invalid")).status).toBe(404);
  expect(mocks.readPublic).not.toHaveBeenCalled();
  expect((await readPublic("f".repeat(64))).status).toBe(404);
  const logo = await readPublic();
  expect(logo.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  expect(Buffer.from(await logo.arrayBuffer())).toEqual(bytes);

  mocks.readPublic.mockResolvedValue({ ...image, visibility: "revocable", draftSeasonId: id });
  mocks.viewer.mockResolvedValue(null);
  expect((await readPublic()).status).toBe(404);
  mocks.viewer.mockResolvedValue({ role: "user", seasonIds: [id] });
  expect((await readPublic()).headers.get("cache-control")).toBe("no-store");
});

it("serves private evidence bytes only after authorization and disables caching on failures too", async () => {
  const read = () => evidenceGet(request, { params: Promise.resolve({ id }) });
  mocks.readEvidence.mockRejectedValueOnce(new AppError(ErrorCode.FORBIDDEN, "admin required"));
  const denied = await read();
  expect(denied.status).toBe(403);
  expect(denied.headers.get("cache-control")).toBe("private, no-store");
  mocks.readEvidence.mockResolvedValue(image);
  const allowed = await read();
  expect(allowed.status).toBe(200);
  expect(allowed.headers.get("cache-control")).toBe("private, no-store");
  expect(Buffer.from(await allowed.arrayBuffer())).toEqual(bytes);
});
