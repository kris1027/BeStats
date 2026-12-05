import type { MetadataRoute } from "next";

import { isIndexableDeployment, siteUrl } from "@/lib/seo/site";

/**
 * `/robots.txt` (spec 0038, AC-7; `lib/seo/AGENTS.md`, Rules).
 *
 * The production deployment lets crawlers read the three pages, keeps them off
 * the API, and names the sitemap. Every other deployment (a preview, a local
 * run, a build with no site URL) shuts them out, so a second origin never
 * competes with the real site. Prerendered, so the build decides the branch.
 */
export default function robots(): MetadataRoute.Robots {
  const origin = siteUrl();
  if (!isIndexableDeployment() || origin === null) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${origin}/sitemap.xml`,
  };
}
