import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { renderTokensCss, TOKENS_CSS, WEB_GRADIENTS } from "../scripts/tokens";
import { GLASS, gradientCss, TOKENS, TOKENS_SRGB } from "./tokens";

/**
 * spec 0039, AC-3: `apps/server/app/tokens.generated.css` is a copy of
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
      .filter(([, value]) => /^oklch\(/.test(value))
      .map(([name]) => name);
    expect(oklch.length).toBeGreaterThan(0);
    expect(Object.keys(TOKENS_SRGB).sort()).toEqual(oklch.sort());
    for (const hex of Object.values(TOKENS_SRGB)) {
      expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

/** The declarations inside one top level block of the generated CSS. */
function block(css: string, selector: string): string[] {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const body = css.slice(start, css.indexOf("}", start));
  return [...body.matchAll(/^\s+--([a-z0-9-]+):/gm)].map((match) => match[1]);
}

/**
 * The kinds the name types in `tokens.ts` promise: the compiler trusts the
 * prefix, so this is where a value written in the wrong form is caught.
 */
const KINDS = [
  { prefix: /^color-/, form: /^(#[0-9a-f]{6}|rgb\(.+\)|oklch\(.+\))$/i },
  { prefix: /^(radius$|radius-|blur-)/, form: /^[\d.]+(rem|px)$/ },
  { prefix: /^(frost-|(page|hero|ambient)-.+-alpha$)/, form: /^[\d.]+%$/ },
];

describe("token kinds", () => {
  it.each(Object.entries(TOKENS))(
    "%s is exactly one kind, written in its form",
    (name, value) => {
      const kinds = KINDS.filter(({ prefix }) => prefix.test(name));
      expect(kinds).toHaveLength(1);
      expect(value).toMatch(kinds[0].form);
    },
  );
});

describe("gradientCss", () => {
  it("writes the angle and every stop, as both apps paint it", () => {
    expect(
      gradientCss({
        angle: 169,
        stops: [
          { color: "a", at: 0 },
          { color: "b", at: 1 },
        ],
      }),
    ).toBe("linear-gradient(169deg, a 0%, b 100%)");
  });

  it("rounds a stop that floating point would not land exactly", () => {
    expect(gradientCss({ angle: 0, stops: [{ color: "a", at: 0.07 }] })).toBe(
      "linear-gradient(0deg, a 7%)",
    );
  });
});

describe("renderTokensCss (covers: AC-3)", () => {
  const css = renderTokensCss();

  it("writes to the server's app folder, wherever it runs from", () => {
    expect(TOKENS_CSS.replaceAll("\\", "/")).toMatch(
      /\/apps\/server\/app\/tokens\.generated\.css$/,
    );
  });

  it("is the same text on every call", () => {
    expect(renderTokensCss()).toBe(css);
  });

  it("puts colours, radii and blurs in @theme, so Tailwind makes utilities of them", () => {
    const theme = block(css, "@theme");
    expect(theme).toEqual(
      Object.keys(TOKENS).filter((name) => /^(color|radius|blur)-/.test(name)),
    );
  });

  it("puts every other token in :root, so the @utility rules can read it", () => {
    const root = block(css, ":root");
    for (const name of Object.keys(TOKENS)) {
      if (/^(color|radius|blur)-/.test(name)) continue;
      expect(root).toContain(name);
    }
  });

  it("writes each token once, with its value from tokens.ts", () => {
    for (const [name, value] of Object.entries(TOKENS)) {
      const lines = css.split("\n").filter((l) => l.startsWith(`  --${name}:`));
      expect(lines).toEqual([`  --${name}: ${value};`]);
    }
  });

  it("emits only the gradients the web paints, plus the glass shadow", () => {
    const gradients = block(css, ":root").filter((name) =>
      name.startsWith("gradient-"),
    );
    expect(gradients).toEqual(WEB_GRADIENTS.map((name) => `gradient-${name}`));
    expect(css).toContain(`  --glass-shadow-value: ${GLASS.shadow};`);
  });

  it("writes a gradient as its angle and every stop at its percentage", () => {
    const { angle, stops } = GLASS.gradients.glass;
    const line = css
      .split("\n")
      .find((l) => l.startsWith("  --gradient-glass:"));
    expect(line).toContain(`linear-gradient(${angle}deg, `);
    for (const { color, at } of stops) {
      expect(line).toContain(`${color} ${at * 100}%`);
    }
  });
});

/**
 * covers: AC-5. The two cyan gradients are now mixed from
 * `color-score-personal` instead of written out, so the mix must land on the
 * exact strings the `v0.0.107` generated copy held, or the app's selected tab
 * and score rim would shift a shade. The old values are written as their
 * bare numbers, as `contrast.test.ts` does, so this file stays outside the
 * colour boundary's exemptions.
 */
const numbers = (color: string) => color.replace(/^rgb\(|\)$/g, "");
describe("derived glass values keep their v0.0.107 strings (covers: AC-5)", () => {
  it("mixes the selected personal sheen to the old stops", () => {
    expect(
      GLASS.gradients["glass-selected-personal"].stops.map((s) =>
        numbers(s.color),
      ),
    ).toEqual(["133 215 237 / 0.95", "80 198 229 / 0.8", "106 207 233 / 0.9"]);
  });

  it("mixes the score rim to the old single cyan at 65%", () => {
    expect(
      GLASS.gradients["glass-rim-score"].stops.map((s) => numbers(s.color)),
    ).toEqual(["80 198 229 / 0.65", "80 198 229 / 0.65"]);
  });
});
