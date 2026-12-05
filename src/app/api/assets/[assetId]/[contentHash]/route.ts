import { parsePublicAssetPath, publicAssetPath } from "@/lib/assets-reference";
import { getCurrentUserAuthorization } from "@/lib/auth/session";
import { readPublicStoredAsset } from "@/lib/assets/storage";

function missingAsset() {
  return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ assetId: string; contentHash: string }> },
) {
  const { assetId, contentHash } = await params;
  const key = parsePublicAssetPath(publicAssetPath(assetId, contentHash));
  const asset = key && (await readPublicStoredAsset(key.id, key.contentHash));
  if (!asset) return missingAsset();
  if (asset.draftSeasonId) {
    const viewer = await getCurrentUserAuthorization();
    if (
      !viewer ||
      (viewer.role !== "super_admin" && !viewer.seasonIds.includes(asset.draftSeasonId))
    )
      return missingAsset();
  }
  return new Response(new Uint8Array(asset.bytes), {
    headers: {
      "Content-Type": asset.contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control":
        asset.visibility === "immutable" ? "public, max-age=31536000, immutable" : "no-store",
    },
  });
}
