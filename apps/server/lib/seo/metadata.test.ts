import { afterEach, describe, expect, it, vi } from "vitest";

import { pageMetadata } from "./metadata";

/**
 * covers: spec 0016, AC-3, AC-10, AC-11; spec 0038, AC-12
 *
 * `/privacy` and `/terms` take their canonical, Open Graph and X card from
 * this helper, so its output with and without a site URL is the contract.
 */
const ORIGIN = "https://bestats.example";

afterEach(() => vi.unstubAllEnvs());

describe("pageMetadata (AC-10)", () => {
  it("builds the canonical, Open Graph and X card from one input", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", `${ORIGIN}/`);

    const metadata = pageMetadata({
      title: "Privacy Policy",
      description: "How BeStats protects your data.",
      path: "/privacy",
    });

    expect(metadata).toEqual({
      title: "Privacy Policy",
      description: "How BeStats protects your data.",
      alternates: { canonical: `${ORIGIN}/privacy` },
      openGraph: {
        title: "Privacy Policy",
        description: "How BeStats protects your data.",
        url: `${ORIGIN}/privacy`,
        siteName: "BeStats",
        locale: "en_US",
        type: "website",
        images: [`${ORIGIN}/opengraph-image`],
      },
      twitter: {
        card: "summary_large_image",
        title: "Privacy Policy",
        description: "How BeStats protects your data.",
        images: [`${ORIGIN}/opengraph-image`],
      },
    });
  });

  describe("with no site URL (AC-3)", () => {
    it("omits the canonical, og:url and every image", () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", undefined);

      const metadata = pageMetadata({
        title: "Terms of Service",
        description: "The rules for using BeStats.",
        path: "/terms",
      });

      expect(metadata.alternates).toBeUndefined();
      expect(metadata.openGraph?.url).toBeUndefined();
      expect(metadata.openGraph?.images).toBeUndefined();
      expect(metadata.twitter?.images).toBeUndefined();
    });
  });
});
