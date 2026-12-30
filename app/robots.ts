import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/library", "/create/", "/orders", "/account"] },
    sitemap: `${env.APP_URL}/sitemap.xml`,
  };
}
