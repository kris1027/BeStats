import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

/**
 * covers: spec 0040, AC-3, AC-4, AC-6 and AC-7. The app's layers point one
 * way (`app` → `features` → `ui` → `lib`), so `lib/` never learns about a
 * screen and `ui/` never learns about tracking. Test files are skipped, like
 * in `ui/theme/ui-boundary.test.ts`, because tests mount routes and screens
 * on purpose.
 */
const SRC = __dirname;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });
}

const posix = (path: string) => path.split(sep).join("/");

const FILES = sourceFiles(SRC).map((path) => ({
  path: posix(relative(SRC, path)),
  text: readFileSync(path, "utf8"),
}));

const SPECIFIER = /(?:\bfrom|\bimport|\brequire)\s*\(?\s*["']([^"'\n]+)["']/g;

/** Every module specifier a file imports, requires or loads lazily. */
function specifiers(text: string): string[] {
  return [...text.matchAll(SPECIFIER)].map((match) => match[1]);
}

/**
 * The path under `src/` a specifier points at, or null for a package or a
 * file outside `src/` (assets, `app.json`).
 */
function target(file: string, specifier: string): string | null {
  if (specifier.startsWith("@/")) return specifier.slice(2);
  if (!specifier.startsWith(".")) return null;
  const path = posix(relative(SRC, join(SRC, dirname(file), specifier)));
  return path.startsWith("../") ? null : path;
}

const layer = (path: string) => path.split("/")[0];

/** Which layers each layer may not import (spec 0040, Layers and import rules). */
const FORBIDDEN: Record<string, string[]> = {
  lib: ["ui", "features", "app"],
  ui: ["features", "app"],
  features: ["app"],
};

/** A leaf route renders one feature screen; layouts and the intent hook may import anything. */
const isLeafRoute = (path: string) =>
  path.startsWith("app/") &&
  !/(^|\/)(_layout|\+native-intent)\.tsx?$/.test(path);

const ROUTE_IMPORT = /^(@\/features\/|@bestats\/core\/|expo-router$|react$)/;

/** One line per bad import, `file → specifier`, so a failure names both. */
function offenders(
  bad: (file: string, specifier: string) => boolean,
): string[] {
  return FILES.flatMap(({ path, text }) =>
    specifiers(text)
      .filter((specifier) => bad(path, specifier))
      .map((specifier) => `${path} → ${specifier}`),
  );
}

test("layers import one way: lib, then ui, then features, then app", () => {
  expect(
    offenders((file, specifier) => {
      const to = target(file, specifier);
      return to !== null && (FORBIDDEN[layer(file)] ?? []).includes(layer(to));
    }),
  ).toEqual([]);
});

test("leaf routes import only features, core, expo-router and react", () => {
  expect(
    offenders(
      (file, specifier) => isLeafRoute(file) && !ROUTE_IMPORT.test(specifier),
    ),
  ).toEqual([]);
});

test("relative imports stay inside one folder", () => {
  expect(
    offenders((file, specifier) => {
      if (!specifier.startsWith(".")) return false;
      const to = target(file, specifier);
      // An asset or `global.css` has no `@/` module path; only code counts.
      if (to === null || /\.(css|png|svg|json)$/.test(to)) return false;
      return dirname(to) !== dirname(file);
    }),
  ).toEqual([]);
});

test("no barrel files in features or ui, apart from ui/icons", () => {
  const barrels = FILES.map(({ path }) => path).filter(
    (path) =>
      /^(features|ui)\//.test(path) &&
      /(^|\/)index\.tsx?$/.test(path) &&
      path !== "ui/icons/index.ts",
  );
  expect(barrels).toEqual([]);
});
