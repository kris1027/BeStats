import { readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const APP_DIR = dirname(fileURLToPath(import.meta.url));

// The files Next.js turns into a route or a route level boundary.
const ROUTE_FILE =
  /^(page|route|layout|not-found|error|loading|default|template|robots|sitemap|opengraph-image|twitter-image|icon|apple-icon|manifest)\.(tsx?|js)$|^favicon\.ico$/;

/**
 * Every route file the server may have (spec 0038, AC-1): the three pages,
 * their layout and 404, the metadata routes, and the mobile API. A new page
 * or route fails here until it is added on purpose.
 */
const ALLOWED = [
  "favicon.ico",
  "layout.tsx",
  "not-found.tsx",
  "opengraph-image.tsx",
  "page.tsx",
  "privacy/page.tsx",
  "robots.ts",
  "sitemap.ts",
  "terms/page.tsx",
];

function routeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(path);
    return ROUTE_FILE.test(entry.name) ? [relative(APP_DIR, path)] : [];
  });
}

describe("the server's routes (spec 0038, AC-1)", () => {
  const files = routeFiles(APP_DIR);

  it("has only the allowed pages and metadata routes outside /api/v1", () => {
    expect(files.filter((file) => !file.startsWith("api/v1/")).sort()).toEqual(
      ALLOWED,
    );
  });

  it("keeps every API route under /api/v1, as route handlers", () => {
    const api = files.filter((file) => file.startsWith("api/"));
    expect(api.length).toBeGreaterThan(0);
    for (const file of api) {
      expect(file).toMatch(/^api\/v1\/.+\/route\.ts$/);
    }
  });
});
