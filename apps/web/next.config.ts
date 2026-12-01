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
 *
 * TMDB serves every poster, backdrop, profile and still the app renders, and
 * IGDB every game cover; `lib/tmdb` and `lib/igdb` build those URLs from the
 * hardcoded `TMDB_IMAGE_BASE` and `IGDB_IMAGE_BASE` (spec 0002, AC-20; spec
 * 0025, AC-11), so the image config below needs no remote host of its own.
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
   * A custom loader points every `next/image` at its host's own pre-sized
   * files, so the browser loads from TMDB's or IGDB's CDN and Vercel's
   * optimizer, whose Hobby quota a catalog this size outgrows, never runs
   * (prompts/tmdb-image-loader.md). One file sizes both hosts through core's `sizeImageUrl`, because Next
   * takes a single `loaderFile` (spec 0025, AC-11).
   *
   * The loader alone leaves `/_next/image` answering anyone who still holds an
   * old URL, so the optimizer is also given no source of ours to fetch: no
   * `remotePatterns`, and an empty `localPatterns`, because an absent one allows
   * every local path (prompts/close-image-optimizer.md). Next still appends
   * its static import folders (`/_next/static/media/**` and the immutable
   * one) to any array, which stay harmless only while no code imports an
   * image file. The image hosts are recorded by `TMDB_IMAGE_BASE` and
   * `IGDB_IMAGE_BASE` in `packages/core/src/{tmdb/images,igdb/constants}.ts`.
   */
  images: {
    loader: "custom",
    loaderFile: "./lib/images/loader.ts",
    localPatterns: [],
  },
};

export default nextConfig;
