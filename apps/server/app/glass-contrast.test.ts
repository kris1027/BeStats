import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * covers: prompts/frosted-glass.md at v0.0.105, AC-3; spec 0039, AC-7
 *
 * The plates' contrast is proved from the token values in core
 * (`packages/core/src/tokens-contrast.test.ts`). What stays web specific is
 * the fallback: for anyone who asks for less transparency or more contrast,
 * and for a browser that cannot blur, the one plate the web paints (the
 * control plate) turns opaque and stops blurring. That lives in
 * `globals.css`, so it is checked here.
 */
const CSS = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

describe("frosted plate fallbacks", () => {
  it("turns the control plate solid and stops its blur in each fallback", () => {
    const fallbacks = [
      "@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)",
      "@supports not (",
    ];
    for (const opening of fallbacks) {
      const start = CSS.indexOf(opening);
      expect(start, opening).toBeGreaterThan(-1);
      const block = CSS.slice(start, CSS.indexOf("}\n}", start));
      expect(block).toContain("--frost-control: 100%;");
      expect(block).toContain("--frost-blur-control: none;");
    }
  });

  it("paints the plate from the frost and blur the fallbacks switch", () => {
    const start = CSS.indexOf("@utility glass-plate {");
    expect(start).toBeGreaterThan(-1);
    const rule = CSS.slice(start, CSS.indexOf("\n}", start));
    expect(rule).toContain("var(--frost-control)");
    expect(rule).toContain("var(--frost-blur-control)");
  });
});
