import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { requireApplicationOrigin } from "@/lib/runtime/public-config";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api",
        "/auth",
        "/forgot-password",
        "/integrations",
        "/invite",
        "/login",
        "/my",
        "/reset-password",
        "/settings",
        "/team-invites",
        "/*?*fromStats=",
        "/*?*statsMap=",
        "/*?*statsPlayer=",
        "/*?*statsSide=",
      ],
    },
    sitemap: `${requireApplicationOrigin()}/sitemap.xml`,
  };
}
