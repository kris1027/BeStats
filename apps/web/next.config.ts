import { join } from "node:path";
import type { NextConfig } from "next";

/**
 * The workspace root, two folders above this app (spec 0034, Tooling). Turbopack
 * and output tracing both default to this folder, which would leave
 * `packages/core` outside what the build can resolve and ship.
 */
const WORKSPACE_ROOT = join(__dirname, "..", "..");

/**
 * Cache Components is on from the first data feature rather than adopted later
 * as a migration across finished pages (spec 0002, AC-4). Every route from here
 * on must be prerenderable or explicitly opt out with `export const instant =
 * false`, and every cached read calls `cacheLife` inside its own scope.
 */
const nextConfig: NextConfig = {
  cacheComponents: true,
  turbopack: { root: WORKSPACE_ROOT },
  outputFileTracingRoot: WORKSPACE_ROOT,
  // `@bestats/core` ships TypeScript source with no build step, so Next
  // compiles it like the app's own files (spec 0034, Tooling).
  transpilePackages: ["@bestats/core"],
  // No `redirects()`: every old page is gone and answers 404, and `/` is the
  // home page itself (spec 0038, AC-1, AC-2).
  /**
   * The two link verification files are JSON, and Apple's has no extension,
   * so without this it would be served as `application/octet-stream` and the
   * app's Universal Links would never verify (spec 0033, child 0036). The
   * files themselves come from `pnpm app-links` once the Apple Team ID and
   * the Android signing fingerprint exist (prompts/mobile-deep-links.md).
   */
  async headers() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
      {
        source: "/.well-known/assetlinks.json",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
    ];
  },
  /**
   * No page uses `next/image` any more: the icon and logos are plain `<img>`
   * tags (spec 0038), and the mobile app sizes its own image URLs. The
   * optimizer is still given no source of ours to fetch, so `/_next/image`
   * cannot be used to make the server fetch for anyone: no `remotePatterns`,
   * and an empty `localPatterns`, because an absent one allows every local
   * path (prompts/close-image-optimizer.md).
   */
  images: {
    localPatterns: [],
  },
};

export default nextConfig;
