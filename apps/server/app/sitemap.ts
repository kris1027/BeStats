import type { MetadataRoute } from "next";

import { isIndexableDeployment, siteUrl } from "@/lib/seo/site";

/** The three pages the site has (spec 0038, AC-1). */
const PAGES = ["/", "/privacy", "/terms"];

/**
 * `/sitemap.xml` (spec 0038, AC-7): exactly the three page URLs on the
 * production deployment, and an empty `urlset` anywhere else, matching
 * `robots.txt`. Every entry is absolute, built from `siteUrl()`
 * (`lib/seo/AGENTS.md`, the absolute URL rule). It reads no request state and
 * no catalog, so the build prerenders it.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  if (!isIndexableDeployment() || origin === null) return [];
  return PAGES.map((path) => ({
    url: path === "/" ? origin : `${origin}${path}`,
  }));
}
