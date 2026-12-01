import { describe, expect, it } from "vitest";

import nextConfig from "./next.config";

/**
 * The routing, header and image settings that are one word away from being
 * wrong, where the wrong word is not a crash but a quiet problem: a redirect
 * that hides a 404, an app link file Apple cannot parse, or an optimizer that
 * fetches for anyone.
 */
describe("next.config", () => {
  /** covers: spec 0038, AC-1, AC-2 */
  it("redirects nothing, so every removed page answers 404 and / renders", () => {
    expect(nextConfig.redirects).toBeUndefined();
  });

  /** covers: spec 0033, child 0036 */
  it("serves both app link files as JSON", async () => {
    const headers = await nextConfig.headers?.();

    for (const file of [
      "/.well-known/apple-app-site-association",
      "/.well-known/assetlinks.json",
    ]) {
      expect(headers).toContainEqual({
        source: file,
        headers: [{ key: "Content-Type", value: "application/json" }],
      });
    }
  });

  /** covers: prompts/close-image-optimizer.md, AC-1, AC-4 */
  it("gives the image optimizer no source it may fetch", () => {
    expect(nextConfig.images?.loader).toBe("custom");
    expect(nextConfig.images?.loaderFile).toBe("./lib/images/loader.ts");
    expect(nextConfig.images?.remotePatterns).toBeUndefined();
    expect(nextConfig.images?.domains).toBeUndefined();
    expect(nextConfig.images?.localPatterns).toEqual([]);
  });

  /** covers: prompts/tmdb-image-loader.md, AC-4; spec 0025, AC-11 */
  it("loads images through the host dispatching loader, never Vercel's optimizer", () => {
    expect(nextConfig.images?.loader).toBe("custom");
    expect(nextConfig.images?.loaderFile).toBe("./lib/images/loader.ts");
  });

  it("keeps Cache Components on, which every route is written against", () => {
    expect(nextConfig.cacheComponents).toBe(true);
  });
});
