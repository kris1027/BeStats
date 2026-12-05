import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * covers: prompts/warm-page-background.md at v0.0.105, AC-6; spec 0039, AC-7
 *
 * `packages/core/src/tokens-contrast.test.ts` holds muted text at 4.5:1 over
 * the brightest pixel the page background's layers can stack to, from the
 * token values alone. That proof only holds if each layer here paints with
 * exactly the colour and strength it checks, so this file pins each
 * `page-*` utility to its tokens.
 */
const CSS = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

/** The body of an `@utility` block. */
function utility(name: string): string {
  const start = CSS.indexOf(`@utility ${name} {`);
  if (start === -1) throw new Error(`@utility ${name} is missing`);
  return CSS.slice(start, CSS.indexOf("\n}", start));
}

describe("page background layers", () => {
  it("draws every layer at the strength the core suite checks", () => {
    for (const [name, tokens] of [
      [
        "page-gradient",
        ["--color-page-top", "--color-page-mid", "--color-page-deep"],
      ],
      ["page-blob-red", ["--color-page-blob-red", "--page-blob-red-alpha"]],
      [
        "page-blob-amber",
        ["--color-page-blob-amber", "--page-blob-amber-alpha"],
      ],
      ["page-blob-deep", ["--color-page-blob-deep", "--page-blob-deep-alpha"]],
      ["page-stripes", ["--color-page-stripe", "--page-stripe-alpha"]],
      ["page-wash", ["--color-page-wash", "--page-wash-alpha"]],
      ["page-vignette", ["--color-page-shade", "--page-shade-alpha"]],
      ["page-grain", ["--page-grain-alpha"]],
    ] as const) {
      for (const token of tokens) {
        expect(utility(name), `${name} uses ${token}`).toContain(
          `var(${token})`,
        );
      }
    }
  });
});
