import { afterEach, describe, expect, it, vi } from "vitest";

import robots from "./robots";

/** covers: spec 0038, AC-7 */
const ORIGIN = "https://bestats.example";

afterEach(() => vi.unstubAllEnvs());

function deployment(context?: string, site?: string) {
  vi.stubEnv("CONTEXT", context);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", site);
}

describe("robots.txt", () => {
  it("opens the pages, closes the API and names the sitemap on Netlify production", () => {
    deployment("production", ORIGIN);

    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: `${ORIGIN}/sitemap.xml`,
    });
  });

  it.each([
    ["a Netlify deploy preview", "deploy-preview", ORIGIN],
    ["a Netlify branch deploy", "branch-deploy", ORIGIN],
    ["a local run", undefined, ORIGIN],
    ["production with no site URL", "production", undefined],
  ])("disallows everything and names no sitemap on %s", (_, context, site) => {
    deployment(context, site);

    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });
});
