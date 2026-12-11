import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Product photos from live price data (SerpApi returns Google Shopping thumbnails).
    remotePatterns: [
      { protocol: "https", hostname: "*.gstatic.com" },
      { protocol: "https", hostname: "serpapi.com", pathname: "/searches/**" },
    ],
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
