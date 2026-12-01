import { extname } from "node:path";
import { TOKENS } from "@bestats/core/tokens";
import { describe, expect, it } from "vitest";

import {
  isDotfile,
  readWorkspaceFile as read,
  workspaceFiles,
} from "./workspace-files";

/**
 * covers: AC-1, AC-2, AC-3, AC-4
 *
 * Spec 0004's token rules are single direction rules: a colour lives in one
 * file and nowhere else (since spec 0039, `packages/core/src/tokens.ts`), the typeface is Inter and nothing else, and
 * the theme has no light/dark split to fall out of sync. Each of them holds
 * perfectly the day it ships and then erodes one hardcoded hex at a time, in
 * whichever component a later feature adds, long after anyone thinks to run
 * the grep by hand.
 *
 * `/check verify` greps for all of this once. This file makes the same three
 * greps part of the suite, in the shape `security-boundary.test.ts` already
 * established for the service role key.
 *
 * The walk covers the whole repository rather than a list of directories, for
 * the same reason that file gives: the violation arrives in a directory nobody
 * remembered to add. "The whole repository" is the workspace, found from this
 * file rather than the working directory, so `apps/mobile` and `packages/core`
 * are held to the same rule (spec 0034, Tooling). Paths are relative to the
 * workspace root (`workspace-files.ts`).
 */

/**
 * Directories skipped at any depth. Dependencies and build output are not ours
 * to police; documentation and the design references are where the raw hex
 * values legitimately live, being the source these tokens were read from.
 *
 * Expo's generated native folders (`apps/mobile/ios`, `apps/mobile/android`)
 * are skipped by the walker itself, by path rather than by name, as
 * `GENERATED_DIRS` in `workspace-files.ts` explains.
 */
const EXCLUDED_DIRS = new Set([
  "node_modules",
  "coverage",
  "docs",
  "design",
  "public",
  "supabase",
  "fixtures",
  "__fixtures__",
]);

/**
 * Every extension a colour value could reach the browser through, not just the
 * component ones. A second stylesheet, or a config file that hands a colour to
 * a plugin, breaks the rule exactly as a hardcoded hex in a component does.
 */
const SCANNED_EXTENSIONS = new Set([".ts", ".tsx", ".css", ".mjs", ".js"]);

/**
 * Paths the colour rule does not apply to: this file, whose own subject is
 * the rule; `packages/core/src/tokens.ts`, the one hand written home of every
 * colour (spec 0039, AC-1); the web's `tokens.generated.css`, which
 * `pnpm tokens` writes from it and core's `tokens.test.ts` keeps equal to
 * it; and the colour maths in `packages/core/src/color/` with the contrast
 * suite, which parse and check colour values by their nature.
 * `globals.css` is not exempt: it holds web behaviour and reads every value
 * as a variable.
 */
const EXEMPT_FROM_COLOUR_RULE =
  /^(apps\/web\/(design-tokens-boundary\.test\.ts|app\/tokens\.generated\.css)|packages\/core\/src\/(tokens\.ts|tokens-contrast\.test\.ts|color\/[a-z-]+(\.test)?\.ts))$/;

const SOURCE_FILES = workspaceFiles({
  skipDirs: EXCLUDED_DIRS,
  keep: (path) =>
    !isDotfile(path) &&
    SCANNED_EXTENSIONS.has(extname(path)) &&
    !EXEMPT_FROM_COLOUR_RULE.test(path),
});

const GLOBALS_CSS = read("apps/web/app/globals.css");

describe("typeface boundary (AC-2)", () => {
  it("finds no trace of the starter's typefaces in application code", () => {
    const offenders = SOURCE_FILES.filter((path) => /geist/i.test(read(path)));

    expect(offenders).toEqual([]);
  });

  it("finds no Geist declaration left in the stylesheet", () => {
    expect(GLOBALS_CSS).not.toMatch(/geist/i);
  });

  it("keeps Inter as the one typeface the root layout loads", () => {
    const layout = read("apps/web/app/layout.tsx");

    expect(layout).toMatch(/from "next\/font\/google"/);
    expect(layout.match(/Inter\(/g)).toHaveLength(1);
  });
});

describe("colour boundary (AC-3, AC-4)", () => {
  /**
   * Any colour literal at all, not just today's brand values. Naming the six
   * current colours would pass the moment someone pastes a seventh, which is
   * the way this rule actually erodes.
   *
   * Functional notation counts too. `tokens.ts` already writes one
   * (`color-border`), so a component reaching for `rgb(...)` instead of a hex
   * is a realistic way past a hex only grep rather than a hypothetical one.
   */
  const COLOUR_LITERAL =
    /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi;

  /**
   * The showcase deliberately builds a light, non brand swatch as a data URI
   * so the plate rule has something legible to fail against (AC-5). It is test
   * fixture artwork living in a development only route, not a product colour.
   */
  const ALLOWED = new Map([["apps/web/app/showcase/page.tsx", ["#C8B89A"]]]);

  it("keeps every colour value in core's tokens and out of everything else", () => {
    const offenders = SOURCE_FILES.flatMap((path) => {
      const allowed = ALLOWED.get(path) ?? [];
      const found = read(path).match(COLOUR_LITERAL) ?? [];
      const unexpected = found.filter(
        (value) =>
          !allowed.some((ok) => ok.toLowerCase() === value.toLowerCase()),
      );
      return unexpected.map((value) => `${path}: ${value}`);
    });

    expect(offenders).toEqual([]);
  });

  it("declares the product tokens the badges and plates read from", () => {
    for (const token of [
      "color-rating-tmdb",
      "color-score-personal",
      "color-glass-plate-panel",
      "color-ring",
    ]) {
      expect(TOKENS).toHaveProperty(token);
    }
  });

  /**
   * The shadcn bare aliases (`--background`, `--ring` and the rest) are gone
   * (spec 0039, AC-6), so a rule still reading one would resolve to nothing
   * and drop its colour silently, the focus ring first among them.
   */
  it("reads no bare alias in globals.css", () => {
    const bare =
      /var\(--(background|foreground|card|card-foreground|popover|popover-foreground|primary|primary-foreground|secondary|secondary-foreground|muted|muted-foreground|accent|accent-foreground|destructive|border|input|ring)\b/g;
    expect(GLOBALS_CSS.match(bare) ?? []).toEqual([]);
  });
});

/**
 * covers: spec 0039, AC-2. `globals.css` keeps only web behaviour and reads
 * every value from the generated file, so a `var()` naming a token that was
 * pruned or renamed in core would resolve to nothing and drop its colour
 * without any error.
 */
describe("generated token CSS (spec 0039, AC-2)", () => {
  const GENERATED = read("apps/web/app/tokens.generated.css");
  const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
  const defined = (css: string) =>
    new Set(
      [...withoutComments(css).matchAll(/--([a-z0-9-]+)\s*:/g)].map(
        (match) => match[1],
      ),
    );

  it("imports the generated tokens right after Tailwind", () => {
    const imports = [...GLOBALS_CSS.matchAll(/@import\s+"([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(imports.slice(0, 2)).toEqual([
      "tailwindcss",
      "./tokens.generated.css",
    ]);
  });

  it("reads no variable that neither file nor next/font defines", () => {
    const known = new Set([
      ...defined(GENERATED),
      ...defined(GLOBALS_CSS),
      "font-inter",
    ]);
    const reads = [
      ...withoutComments(GLOBALS_CSS).matchAll(/var\(--([a-z0-9-]+)/g),
    ].map((match) => match[1]);
    expect(reads.length).toBeGreaterThan(0);
    expect(reads.filter((name) => !known.has(name))).toEqual([]);
  });

  it("declares no token value of its own", () => {
    const own = defined(GLOBALS_CSS);
    expect(
      Object.keys(TOKENS).filter(
        (name) => own.has(name) && !/^frost-/.test(name),
      ),
    ).toEqual([]);
  });
});

describe("theme boundary (AC-1)", () => {
  it("has one theme, with no dark variant structure to drift out of sync", () => {
    expect(GLOBALS_CSS).not.toMatch(/@custom-variant\s+dark/);
    expect(GLOBALS_CSS).not.toMatch(/(^|[\s,{])\.dark\b/m);
  });

  it("tells the browser the one theme is a dark one", () => {
    expect(GLOBALS_CSS).toMatch(/color-scheme:\s*dark/);
  });
});
