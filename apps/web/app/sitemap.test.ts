import { afterEach, describe, expect, it, vi } from "vitest";

import sitemap from "./sitemap";

/** covers: spec 0038, AC-7 */
const ORIGIN = "https://bestats.example";

afterEach(() => vi.unstubAllEnvs());

describe("sitemap.xml", () => {
  it("lists exactly the three pages on the production deployment", () => {
    vi.stubEnv("CONTEXT", "production");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", ORIGIN);

    expect(sitemap()).toEqual([
      { url: ORIGIN },
      { url: `${ORIGIN}/privacy` },
      { url: `${ORIGIN}/terms` },
    ]);
  });

  it("is empty on any other deployment", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("CONTEXT", "deploy-preview");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", ORIGIN);

    expect(sitemap()).toEqual([]);
  });
});
