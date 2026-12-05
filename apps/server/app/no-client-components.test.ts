import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The three pages, their shell and the 404 (spec 0038, AC-5). */
const ENTRIES = [
  "app/layout.tsx",
  "app/page.tsx",
  "app/not-found.tsx",
  "app/privacy/page.tsx",
  "app/terms/page.tsx",
];

const EXTENSIONS = [".tsx", ".ts"];
const IMPORT = /(?:import|export)\s[^'"]*?from\s+["']([^"']+)["']/g;

/** The app's own file an import names, or null for a package import. */
function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = join(WEB_ROOT, specifier.slice(2));
  else if (specifier.startsWith(".")) base = resolve(dirname(from), specifier);
  else return null;
  for (const candidate of [
    base,
    ...EXTENSIONS.map((ext) => base + ext),
    ...EXTENSIONS.map((ext) => join(base, `index${ext}`)),
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  throw new Error(`Cannot resolve ${specifier} from ${from}`);
}

/** Every app file the entries reach, following `@/` and relative imports. */
function reachable(): string[] {
  const seen = new Set<string>();
  const stack = ENTRIES.map((entry) => join(WEB_ROOT, entry));
  while (stack.length > 0) {
    const file = stack.pop() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const match of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const next = resolveImport(file, match[1]);
      if (next !== null) stack.push(next);
    }
  }
  return [...seen].map((file) => relative(WEB_ROOT, file)).sort();
}

describe("the pages ship no Client Component (spec 0038, AC-5)", () => {
  const files = reachable();

  it("reaches the shell pieces, so the walk really follows imports", () => {
    expect(files).toEqual(
      expect.arrayContaining([
        "components/glass-pill.tsx",
        "components/layout/site-footer.tsx",
        "components/layout/site-header.tsx",
        "components/legal/legal-document.tsx",
        "components/store-pills.tsx",
      ]),
    );
  });

  it("finds no 'use client' module among them", () => {
    const client = files.filter((file) =>
      /^\s*["']use client["']/m.test(
        readFileSync(join(WEB_ROOT, file), "utf8").slice(0, 300),
      ),
    );
    expect(client).toEqual([]);
  });
});
