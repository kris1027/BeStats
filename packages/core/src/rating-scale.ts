import { channelsFromHex, channelsFromOklch } from "./color/contrast";
import { hexByte } from "./color/oklch";
import { TOKENS } from "./tokens";

/**
 * Where the community rating scale's three colours sit
 * (prompts/community-rating-scale.md, decision 2, moved by the owner on
 * 2026-12-13): the common reading of a 10 point score (TMDB's own rings,
 * Metacritic) is green from 7, amber in the middle and red at 4 and below,
 * so a good 7 reads green rather than nearly yellow.
 */
export const RATING_SCALE_STOPS = [
  { at: 4, token: "color-rating-low" },
  { at: 5.5, token: "color-rating-tmdb" },
  { at: 7, token: "color-rating-high" },
] as const;

type Lab = [number, number, number];

/** A stop's token in OKLab, Björn Ottosson's sRGB to OKLab matrices. */
function labOfToken(token: (typeof RATING_SCALE_STOPS)[number]["token"]): Lab {
  const rgb = channelsFromHex(TOKENS[token]);
  if (!rgb) throw new Error(`${token} must be a hex colour`);
  const [r, g, b] = rgb.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** An OKLab colour as `#rrggbb`, through core's one OKLCH to sRGB step. */
function hexFromOklab([lightness, a, b]: Lab): string {
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  const rgb = channelsFromOklch(`${lightness} ${Math.hypot(a, b)} ${hue}`);
  if (!rgb) throw new Error("blend left the OKLCH range");
  return `#${rgb.map((c) => hexByte(c * 255)).join("")}`;
}

/**
 * A community rating's colour (TMDB's or IGDB's, 0 to 10): red at the low
 * stop and below, amber in the middle, green at the top stop and
 * above, blended in OKLab between them (owner's choice of a smooth scale,
 * 2026-12-13). OKLab, not sRGB, because an sRGB blend of amber and green
 * goes muddy olive in the middle, where most ratings fall. It reads only the tokens, so the colours stay in
 * `tokens.ts`, and it lives in core so no app copies the rule. The user's
 * own score never takes it: that stays `score-personal` cyan, and no point
 * on this scale is cyan (AGENTS.md section 9; packages/core/AGENTS.md,
 * Design rules).
 *
 * @param value A community rating at full precision; out of range clamps.
 * @returns The colour as `#rrggbb`.
 */
export function communityRatingColor(value: number): string {
  const [low, mid, high] = RATING_SCALE_STOPS;
  if (value <= low.at) return TOKENS[low.token];
  if (value >= high.at) return TOKENS[high.token];
  const [from, to] = value <= mid.at ? [low, mid] : [mid, high];
  const share = (value - from.at) / (to.at - from.at);
  const a = labOfToken(from.token);
  const b = labOfToken(to.token);
  return hexFromOklab([
    a[0] + (b[0] - a[0]) * share,
    a[1] + (b[1] - a[1]) * share,
    a[2] + (b[2] - a[2]) * share,
  ]);
}
