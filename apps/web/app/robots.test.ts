import { afterEach, describe, expect, it, vi } from "vitest";

import robots from "./robots";

/** covers: spec 0038, AC-7 */
const ORIGIN = "https://bestats.example";

afterEach(() => vi.unstubAllEnvs());

function deployment(vercelEnv?: string, context?: string, site?: string) {
  vi.stubEnv("VERCEL_ENV", vercelEnv);
  vi.stubEnv("CONTEXT", context);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", site);
}

describe("robots.txt", () => {
  it.each([
    ["Vercel production", "production", undefined],
    ["Netlify production", undefined, "production"],
  ])(
    "opens the pages, closes the API and names the sitemap on %s",
    (_, vercelEnv, context) => {
      deployment(vercelEnv, context, ORIGIN);

      expect(robots()).toEqual({
        rules: { userAgent: "*", allow: "/", disallow: "/api/" },
        sitemap: `${ORIGIN}/sitemap.xml`,
      });
    },
  );

  it.each([
    ["a Vercel preview", "preview", undefined, ORIGIN],
    ["a Netlify deploy preview", undefined, "deploy-preview", ORIGIN],
    ["a local run", undefined, undefined, ORIGIN],
    ["production with no site URL", "production", "production", undefined],
  ])(
    "disallows everything and names no sitemap on %s",
    (_, vercelEnv, context, site) => {
      deployment(vercelEnv, context, site);

      expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    },
  );
});
