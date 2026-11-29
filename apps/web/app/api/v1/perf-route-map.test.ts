import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  EXCLUDED,
  mappedRoutes,
  READS,
} from "../../../../../scripts/perf/routes";

/**
 * covers: spec 0037, AC-17. Every `/api/v1` route file is either timed by
 * `pnpm perf:api` (the route map) or excluded with a reason, so a new route
 * cannot go unmeasured without anyone noticing.
 */
const ROOT = fileURLToPath(new URL(".", import.meta.url));

function routeFolders(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return routeFolders(path);
    if (entry.name !== "route.ts") return [];
    return [dir.slice(ROOT.length).replaceAll("\\", "/")];
  });
}

describe("the perf route map", () => {
  const routes = routeFolders(ROOT).sort();
  const mapped = mappedRoutes();

  it("maps or excludes every route file", () => {
    const missing = routes.filter(
      (route) => !mapped.has(route) && !(route in EXCLUDED),
    );
    expect(missing, "add these to scripts/perf/routes.ts").toEqual([]);
  });

  it("names only routes that exist, each in one place", () => {
    for (const route of [...mapped, ...Object.keys(EXCLUDED)]) {
      expect(routes, route).toContain(route);
    }
    for (const route of mapped)
      expect(EXCLUDED, route).not.toHaveProperty(route);
  });

  it("gives every read a unique name and an /api/v1 path", () => {
    const names = READS.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
    for (const entry of READS) {
      expect(entry.path.startsWith("/api/v1/"), entry.name).toBe(true);
      expect(entry.auth, entry.name).toBe(entry.route.startsWith("me/"));
    }
  });
});
