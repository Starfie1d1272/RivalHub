import { customType } from "drizzle-orm/pg-core";
import { displayPublicAsset, storePublicAsset } from "@/lib/assets-reference";

/** Public object identities are stored independently of their display origin. */
export const publicAsset = customType<{ data: string; driverData: string }>({
  dataType: () => "text",
  fromDriver: displayPublicAsset,
  toDriver: storePublicAsset,
});
