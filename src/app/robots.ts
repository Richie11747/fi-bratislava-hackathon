import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/actions/context";
import { FI_APPROVED } from "@/lib/brand";
import { isDemoMode } from "@/lib/env";

export const dynamic = "force-dynamic"; // demo or real site is decided by the running server, not by the build

export default function robots(): MetadataRoute.Robots {
  if (isDemoMode() || !FI_APPROVED) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/auth", "/dashboard", "/design", "/join", "/judge", "/login", "/profile"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
