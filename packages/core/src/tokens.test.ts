import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { renderTokensCss, TOKENS_CSS } from "../scripts/tokens";
import { TOKENS, TOKENS_SRGB } from "./tokens";

/**
 * spec 0039, AC-3: `apps/web/app/tokens.generated.css` is a copy of
 * `tokens.ts`, so a value changed here without `pnpm tokens` would leave the
 * web a shade apart from the app. CI runs this suite, which makes that drift
 * a failed check rather than a quiet difference.
 */
describe("design tokens", () => {
  it("match the web's generated CSS (run `pnpm tokens` if this fails)", () => {
    expect(readFileSync(TOKENS_CSS, "utf8")).toBe(renderTokensCss());
  });

  it("carry the three meaning colours", () => {
    expect(TOKENS["color-rating-tmdb"]).toMatch(/^#/);
    expect(TOKENS["color-score-personal"]).toMatch(/^#/);
    expect(TOKENS["color-status-planned"]).toMatch(/^#/);
  });

  it("give every oklch colour an sRGB copy, and nothing else", () => {
    const oklch = Object.entries(TOKENS)
      .filter(([, value]) => value.startsWith("oklch("))
      .map(([name]) => name);
    expect(oklch.length).toBeGreaterThan(0);
    expect(Object.keys(TOKENS_SRGB).sort()).toEqual(oklch.sort());
    for (const hex of Object.values(TOKENS_SRGB)) {
      expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
