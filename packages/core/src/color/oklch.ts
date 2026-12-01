import { channelsFromOklch } from "./contrast.ts";

/**
 * The colour conversions `tokens.ts` derives its values with (spec 0039,
 * Colour helpers). They moved here from `scripts/tokens.ts`, so the app's
 * sRGB copies and the cyan gradients are computed from the one source
 * instead of parsed out of a stylesheet. Imports carry `.ts` because
 * `pnpm tokens` runs this through plain `node`, which strips types but does
 * not resolve extensionless paths.
 */

/** A straight (not premultiplied) colour, channels 0 to 255, alpha 0 to 1. */
export type Rgba = { r: number; g: number; b: number; a: number };

/**
 * An `oklch(L C H)` colour as sRGB hex, or null when the value is not one.
 * React Native cannot draw oklch, so the page background's colours reach the
 * app as this conversion, built on `channelsFromOklch` so the OKLab maths
 * exists once (AGENTS.md, Commands and repo facts: the token rule).
 */
export function oklchToHex(value: string): string | null {
  if (!value.trim().startsWith("oklch(")) return null;
  const channels = channelsFromOklch(value);
  if (!channels) return null;
  return `#${channels.map((c) => hexByte(c * 255)).join("")}`;
}

/**
 * A 0 to 255 channel as two hex digits, rounded. Both apps spell colours
 * this way (core's `oklchToHex`, the app's alpha and overlay helpers), so the
 * rounding lives once and an sRGB copy never drifts from its token by one
 * step (AGENTS.md, Commands and repo facts: the token rule).
 */
export function hexByte(value: number): string {
  return Math.round(value).toString(16).padStart(2, "0");
}

/**
 * A colour as straight RGBA: `white`, `transparent`, six digit hex or
 * `rgb(r g b / a)`, the forms the glass values are written in. Anything else
 * throws, so a gradient can never be built from a colour this cannot read
 * (AGENTS.md section 3: shows only real values, never a guessed colour).
 */
export function parseColor(value: string): Rgba {
  const text = value.trim();
  if (text === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (text === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const hex = /^#([0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const n = Number.parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgb =
    /^rgb\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/.exec(
      text,
    );
  if (rgb) {
    const alpha =
      rgb[4] === undefined ? 1 : Number(rgb[4]) / (rgb[5] ? 100 : 1);
    return {
      r: Number(rgb[1]),
      g: Number(rgb[2]),
      b: Number(rgb[3]),
      a: alpha,
    };
  }
  throw new Error(`unsupported colour ${text}`);
}

/**
 * CSS `color-mix(in srgb, first weight, second)`: `weight` (0 to 1) of the
 * first colour, the rest of the second, mixed premultiplied as browsers do.
 * The selected personal sheen and the score rim are tinted from the score
 * cyan this way, so the cyan is written once (spec 0039, The core source;
 * AGENTS.md, Commands and repo facts: the token rule).
 */
export function mix(
  first: string | Rgba,
  weight: number,
  second: string | Rgba,
): Rgba {
  const one = typeof first === "string" ? parseColor(first) : first;
  const two = typeof second === "string" ? parseColor(second) : second;
  const w2 = 1 - weight;
  const a = one.a * weight + two.a * w2;
  const channel = (key: "r" | "g" | "b") =>
    a === 0 ? 0 : (one[key] * one.a * weight + two[key] * two.a * w2) / a;
  return { r: channel("r"), g: channel("g"), b: channel("b"), a };
}

/**
 * RGBA in the `rgb(r g b / a)` form the other gradient stops are written in:
 * integer channels and alpha to three decimals, which the app's `Rim` and the
 * contrast suite parse, so a mixed stop reads exactly like a written one
 * (AGENTS.md, Commands and repo facts: the token rule).
 */
export function rgbaCss({ r, g, b, a }: Rgba): string {
  const alpha = Math.round(a * 1000) / 1000;
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${alpha})`;
}
