import { channelsFromHex } from "./color/contrast";
import { TOKENS } from "./tokens";

/**
 * Where the community rating scale's three colours sit
 * (prompts/community-rating-scale.md, decision 2): most catalog ratings fall
 * between 6 and 8, so a straight 0 to 10 ramp would paint nearly every title
 * amber.
 */
export const RATING_SCALE_STOPS = [
  { at: 4, token: "color-rating-low" },
  { at: 6.5, token: "color-rating-tmdb" },
  { at: 8.5, token: "color-rating-high" },
] as const;

function channels(token: (typeof RATING_SCALE_STOPS)[number]["token"]) {
  const rgb = channelsFromHex(TOKENS[token]);
  if (!rgb) throw new Error(`${token} must be a hex colour`);
  return rgb;
}

function hex(rgb: readonly number[]): string {
  return `#${rgb
    .map((channel) =>
      Math.round(channel * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/**
 * A community rating's colour (TMDB's or IGDB's, 0 to 10): red at the low
 * stop and below, amber in the middle, yellow-green at the top stop and
 * above, blended linearly in sRGB between them (owner's choice of a smooth
 * scale, 2026-12-13). It reads only the tokens, so the colours stay in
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
  const a = channels(from.token);
  const b = channels(to.token);
  return hex(a.map((channel, i) => channel + (b[i] - channel) * share));
}
