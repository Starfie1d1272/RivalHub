const assetPath = /^\/api\/assets\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/([0-9a-f]{64})$/;

export function publicAssetPath(id: string, contentHash: string): string {
  return `/api/assets/${id}/${contentHash}`;
}

export function parsePublicAssetPath(
  value: string | null,
): { id: string; contentHash: string } | null {
  const match = value && assetPath.exec(value);
  return match ? { id: match[1]!, contentHash: match[2]! } : null;
}
