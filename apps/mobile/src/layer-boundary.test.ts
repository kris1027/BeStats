import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { SRC, sourceFiles } from "@/test-utils/source-files";

/**
 * covers: spec 0040, AC-3, AC-4, AC-6 and AC-7. The app's layers point one
 * way (`app` → `features` → `ui` → `lib`), so `lib/` never learns about a
 * screen and `ui/` never learns about tracking. Test files are skipped, like
 * in `ui/theme/ui-boundary.test.ts`, because tests mount routes and screens
 * on purpose. The scan covers `apps/mobile/src` only: these layers exist
 * nowhere else, while the security, token and legal scans that walk the
 * whole workspace live with the server and core.
 */
const posix = (path: string) => path.split(sep).join("/");

const FILES = sourceFiles();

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

/**
 * Which layers each layer may not import (spec 0040, Layers and import rules).
 * `test-utils/` holds test helpers that may import anything, so no app code
 * may import it back, or a test mock could ship in the bundle.
 */
const FORBIDDEN: Record<string, string[]> = {
  lib: ["ui", "features", "app", "test-utils"],
  ui: ["features", "app", "test-utils"],
  features: ["app", "test-utils"],
  app: ["test-utils"],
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

test("layers import one way: lib, then ui, then features, then app, never test-utils", () => {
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

/**
 * The eight areas spec 0040 names, each with its own context files. The tests
 * below check both context files that list them, so adding a feature means
 * one edit here and the docs fail until they catch up.
 */
const FEATURES = [
  "account",
  "auth",
  "cards",
  "catalog",
  "library",
  "people",
  "search",
  "titles",
  "tracking",
];

/** A folder's entries, leaving out dotfiles Finder or an editor drops in. */
const entries = (dir: string) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."))
    .map((entry) => ({
      name: entry.name,
      isDirectory: entry.isDirectory(),
    }));

const subfolders = (dir: string) =>
  entries(dir)
    .filter((entry) => entry.isDirectory)
    .map((entry) => entry.name)
    .sort();

// covers: spec 0040, AC-1. The old type folders cannot come back unnoticed.
test("src holds only the layers, global.css and this test", () => {
  expect(
    entries(SRC)
      .map((entry) => entry.name)
      .sort(),
  ).toEqual([
    "app",
    "features",
    "global.css",
    "layer-boundary.test.ts",
    "lib",
    "test-utils",
    "ui",
  ]);
});

// covers: spec 0040, Key invariants. One folder per area, flat, at most one `native/`.
test("each feature folder is flat, apart from one native folder", () => {
  const features = join(SRC, "features");
  expect(subfolders(features)).toEqual(FEATURES);
  const nested = FEATURES.flatMap((feature) => {
    const dir = join(features, feature);
    const extra = subfolders(dir)
      .filter((name) => name !== "native")
      .map((name) => `${feature}/${name}`);
    const deeper = subfolders(dir).includes("native")
      ? subfolders(join(dir, "native")).map(
          (name) => `${feature}/native/${name}`,
        )
      : [];
    return [...extra, ...deeper];
  });
  expect(nested).toEqual([]);
});

/** The longest a screen file may grow before its sections move out (scope M9). */
const SCREEN_MAX_LINES = 300;

/**
 * Lines as an editor numbers them: the newline that ends the last line opens
 * no new one, so a 300 line file counts 300, not 301.
 */
function lineCount(text: string): number {
  return text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
}

// covers: scope M9. A screen draws its sections from files of their own, so
// each part stays easy to read and change.
test(`no feature screen file is over ${SCREEN_MAX_LINES} lines`, () => {
  const long = FILES.filter(({ path }) =>
    /^features\/[^/]+\/[^/]+-screen\.tsx$/.test(path),
  )
    .map(({ path, text }) => ({ path, lines: lineCount(text) }))
    .filter(({ lines }) => lines > SCREEN_MAX_LINES)
    .map(({ path, lines }) => `${path}: ${lines}`);
  expect(long).toEqual([]);
});

// covers: spec 0040, AC-9. An agent opening a feature finds its rules there.
test.each(FEATURES)(
  "features/%s has an AGENTS.md and a CLAUDE.md that imports it",
  (feature) => {
    const dir = join(SRC, "features", feature);
    expect(readFileSync(join(dir, "AGENTS.md"), "utf8").trim()).not.toBe("");
    expect(readFileSync(join(dir, "CLAUDE.md"), "utf8")).toMatch(
      /^@AGENTS\.md$/m,
    );
  },
);

// covers: spec 0040, AC-9. The app's context file names no removed folder
// and links every feature's own AGENTS.md.
test("apps/mobile/AGENTS.md points at the feature folders, not the old ones", () => {
  const agents = readFileSync(join(SRC, "..", "AGENTS.md"), "utf8");
  expect(
    agents.match(
      /src\/(components|screens|theme|__tests__)\/|components\/native\//g,
    ),
  ).toBeNull();
  for (const feature of FEATURES) {
    expect(agents).toContain(`src/features/${feature}/AGENTS.md`);
  }
});

// covers: spec 0040, AC-9. The root context lists every feature too, in the
// same order as this test, so the two copies cannot drift apart.
test("the root AGENTS.md lists every feature folder", () => {
  const root = readFileSync(join(SRC, "..", "..", "..", "AGENTS.md"), "utf8");
  const line = root
    .split("\n")
    .find((text) => text.includes("apps/mobile/src/features/<area>/AGENTS.md"));
  expect(line).toBeDefined();
  expect(line).toContain(`(${FEATURES.join(", ")})`);
});
