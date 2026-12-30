import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/sample", "/privacy"].map((path) => ({ url: env.APP_URL + path }));
}
