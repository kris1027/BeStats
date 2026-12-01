import { describe, expect, it } from "vitest";

import { mix, oklchToHex, parseColor, rgbaCss } from "./oklch";

describe("oklchToHex", () => {
  it("converts oklch to sRGB hex", () => {
    expect(oklchToHex("oklch(1 0 0)")).toBe("#ffffff");
    expect(oklchToHex("oklch(0 0 0)")).toBe("#000000");
    // CSS Color 4's own example: oklch(62.8% 0.2577 29.23) is sRGB red.
    expect(oklchToHex("oklch(62.8% 0.2577 29.23)")).toBe("#ff0000");
  });

  it("returns null for anything that is not oklch()", () => {
    expect(oklchToHex("#123456")).toBeNull();
    expect(oklchToHex("0.5 0 0")).toBeNull();
  });
});

describe("parseColor", () => {
  it("reads the forms the glass values are written in", () => {
    expect(parseColor("white")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("transparent")).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(parseColor("#50c6e5")).toEqual({ r: 80, g: 198, b: 229, a: 1 });
    expect(parseColor("rgb(1 2 3 / 0.5)")).toEqual({
      r: 1,
      g: 2,
      b: 3,
      a: 0.5,
    });
    expect(parseColor("rgb(255 255 255 / 12%)").a).toBeCloseTo(0.12);
  });

  it("throws on a colour it cannot read", () => {
    expect(() => parseColor("oklch(0.5 0 0)")).toThrow();
  });
});

describe("mix", () => {
  it("mixes premultiplied, as CSS color-mix in srgb does", () => {
    expect(
      rgbaCss(mix(mix("#50c6e5", 0.7, "white"), 0.95, "transparent")),
    ).toBe("rgb(133 215 237 / 0.95)");
    expect(rgbaCss(mix("#50c6e5", 0.8, "transparent"))).toBe(
      "rgb(80 198 229 / 0.8)",
    );
  });
});
