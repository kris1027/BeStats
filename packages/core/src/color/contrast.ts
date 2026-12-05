/**
 * Colour channels and WCAG 2 contrast: the one OKLab implementation behind
 * `oklchToHex` and the contrast suite that guards the tokens (spec 0039,
 * Colour helpers). It lives beside `tokens.ts` in core so both apps' values
 * are checked where they are written. Pure maths with no `Intl`, so CI's
 * Node 22 and local Node 24 agree.
 */

/** An sRGB colour as three channels from 0 to 1. */
export type Rgb = [number, number, number];

/** The WCAG AA minimum for body text, which every check here holds to. */
export const TEXT_CONTRAST = 4.5;

/**
 * The channels of a CSS colour as 0 to 1. Browsers serialise a computed
 * sRGB colour as three numbers from 0 to 255 inside the function notation,
 * so the numbers are all that is read, and an alpha after them is ignored.
 * Null when there are not three of them in range.
 */
export function channelsFromComputed(value: string): Rgb | null {
  const numbers = value
    .match(/-?\d*\.?\d+/g)
    ?.slice(0, 3)
    .map(Number);
  if (numbers?.length !== 3) return null;
  if (numbers.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) {
    return null;
  }
  const [r, g, b] = numbers.map((n) => n / 255);
  return [r, g, b];
}

/**
 * The channels of a six digit hex colour, the way `tokens.ts` writes most
 * colours. Null for anything else.
 */
export function channelsFromHex(value: string): Rgb | null {
  const match = value.match(/^#?([0-9a-f]{6})$/i);
  if (!match) return null;
  const [r, g, b] = [0, 2, 4].map(
    (i) => Number.parseInt(match[1].slice(i, i + 2), 16) / 255,
  );
  return [r, g, b];
}

/**
 * The gamma encoded sRGB channels of an OKLCH colour, the notation the page
 * background's tokens keep from their design file. Takes the whole function
 * or just its three numbers (lightness 0 to 1 or a percentage, chroma, hue
 * in degrees); an alpha after them is ignored. Channels outside sRGB are
 * clamped, as a browser draws them. The maths is Björn Ottosson's OKLab to
 * linear sRGB, then the sRGB transfer curve. Null for anything else.
 */
export function channelsFromOklch(value: string): Rgb | null {
  const match = value
    .trim()
    .match(/^(?:oklch\(\s*)?(-?[\d.]+)(%?)\s+(-?[\d.]+)\s+(-?[\d.]+)(?:deg)?/i);
  if (!match) return null;
  const lightness = Number(match[1]) / (match[2] ? 100 : 1);
  const chroma = Number(match[3]);
  const hue = Number(match[4]);
  if (![lightness, chroma, hue].every(Number.isFinite)) return null;
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const [r, g, bl] = linear.map((c) => {
    const x = Math.min(1, Math.max(0, c));
    return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  });
  return [r, g, bl];
}

/**
 * WCAG 2 relative luminance of an sRGB colour, the step `contrastRatio`
 * needs. Exported so the contrast suite can find a gradient's brightest
 * stop, the pixel that decides whether text over it stays legible
 * (AGENTS.md section 3: every view keeps its text readable at 4.5:1).
 */
export function relativeLuminance([r, g, b]: Rgb): number {
  const linear = (c: number) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/**
 * WCAG 2 contrast ratio between two colours, whichever is lighter. The
 * token suite holds every text colour to `TEXT_CONTRAST` with it, so a token
 * change that costs legibility fails in core before either app draws it
 * (AGENTS.md section 3; packages/core/AGENTS.md, Design rules).
 */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort(
    (x, y) => y - x,
  );
  return (hi + 0.05) / (lo + 0.05);
}
