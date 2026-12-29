import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Reads its own data files from disk, which bundling breaks.
  serverExternalPackages: ["fontkit"],
  // The PDF fonts are opened by path, which the build cannot see.
  outputFileTracingIncludes: { "/create/**": ["./assets/fonts/*.ttf"] },
  experimental: {
    // Photos are shrunk in the browser first, to well under this.
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
