import { parsePublicAssetPath } from "@/lib/assets-reference";
import { requireApplicationOrigin } from "@/lib/runtime/public-config";

export function mizarAssetUrl(value: string | null): string | null {
  return value && parsePublicAssetPath(value) ? requireApplicationOrigin() + value : value;
}
