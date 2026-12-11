import type { MetadataRoute } from "next";

/**
 * Keep crawlers off search-result URLs (an unknown query can trigger a paid live
 * store lookup) and off account pages. Product pages stay crawlable.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/search", "/api/", "/go/", "/watchlist", "/settings", "/sign-in", "/auth/", "/unsubscribe"],
    },
  };
}
