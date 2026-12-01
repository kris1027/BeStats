import { describe, expect, it } from "vitest";

import { hexByte, mix, oklchToHex, parseColor, rgbaCss } from "./oklch";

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

describe("hexByte", () => {
  it("rounds a channel to two hex digits, padding a small one", () => {
    expect(hexByte(0)).toBe("00");
    expect(hexByte(10.4)).toBe("0a");
    expect(hexByte(127.5)).toBe("80");
    expect(hexByte(255)).toBe("ff");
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

describe("oklchToHex edges", () => {
  it("reads a percentage lightness and surrounding spaces", () => {
    expect(oklchToHex("  oklch(100% 0 0)")).toBe("#ffffff");
  });

  it("returns null for an oklch() it cannot read", () => {
    expect(oklchToHex("oklch(none)")).toBeNull();
  });

  it("clamps a colour outside sRGB to a valid hex", () => {
    expect(oklchToHex("oklch(0.7 0.4 140)")).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("parseColor edges", () => {
  it("reads upper case hex and rgb() with no alpha as opaque", () => {
    expect(parseColor("#FFFFFF")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("rgb(10 20 30)")).toEqual({ r: 10, g: 20, b: 30, a: 1 });
  });

  it("throws on short hex and comma separated rgb, rather than guessing", () => {
    expect(() => parseColor("#fff")).toThrow(/unsupported colour/);
    expect(() => parseColor("rgb(1, 2, 3)")).toThrow(/unsupported colour/);
  });
});

describe("mix edges", () => {
  it("returns the first colour at weight 1 and the second at weight 0", () => {
    expect(rgbaCss(mix("#50c6e5", 1, "white"))).toBe("rgb(80 198 229 / 1)");
    expect(rgbaCss(mix("#50c6e5", 0, "white"))).toBe("rgb(255 255 255 / 1)");
  });

  it("gives zero channels, not NaN, when both colours are transparent", () => {
    expect(mix("transparent", 0.5, "transparent")).toEqual({
      r: 0,
      g: 0,
      b: 0,
      a: 0,
    });
  });

  it("accepts an already parsed colour", () => {
    expect(mix(parseColor("white"), 0.5, "transparent")).toEqual(
      mix("white", 0.5, "transparent"),
    );
  });
});

describe("rgbaCss", () => {
  it("rounds channels to integers and alpha to three decimals", () => {
    expect(rgbaCss({ r: 1.4, g: 1.6, b: 254.5, a: 0.12345 })).toBe(
      "rgb(1 2 255 / 0.123)",
    );
  });
});
