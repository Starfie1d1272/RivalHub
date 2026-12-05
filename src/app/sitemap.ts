import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublicSeasonCatalog } from "@/lib/data/public-seasons";
import { requireApplicationOrigin } from "@/lib/runtime/public-config";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const seasons = await getPublicSeasonCatalog();
  const paths = ["/", "/seasons", "/teams", "/stats", "/rules", "/privacy"];
  for (const { slug } of seasons) paths.push(`/${encodeURIComponent(slug)}`);
  const origin = requireApplicationOrigin();
  return paths.map((path) => ({ url: new URL(path, origin).href }));
}
