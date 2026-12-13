import { describe, expect, it } from "vitest";

import { channelsFromHex, contrastRatio } from "./color/contrast";
import { communityRatingColor, RATING_SCALE_STOPS } from "./rating-scale";
import { TOKENS } from "./tokens";

/**
 * covers: prompts/community-rating-scale.md, R1, R3 and AC-4: the community
 * rating blends red, amber, yellow-green by value, and its ring arc keeps
 * 3:1 (WCAG non-text contrast) on every surface it sits on.
 */
describe("communityRatingColor", () => {
  it("lands on each stop's token", () => {
    for (const stop of RATING_SCALE_STOPS) {
      expect(communityRatingColor(stop.at)).toBe(TOKENS[stop.token]);
    }
  });

  it("clamps below the low stop and above the high stop", () => {
    expect(communityRatingColor(0)).toBe(TOKENS["color-rating-low"]);
    expect(communityRatingColor(10)).toBe(TOKENS["color-rating-high"]);
    expect(communityRatingColor(-3)).toBe(TOKENS["color-rating-low"]);
  });

  it("blends between stops", () => {
    const blend = communityRatingColor(7.5);
    expect(blend).toMatch(/^#[0-9a-f]{6}$/);
    expect(blend).not.toBe(TOKENS["color-rating-tmdb"]);
    expect(blend).not.toBe(TOKENS["color-rating-high"]);
  });

  it("never paints a community rating the personal cyan", () => {
    for (let tenths = 0; tenths <= 100; tenths += 1) {
      expect(communityRatingColor(tenths / 10)).not.toBe(
        TOKENS["color-score-personal"],
      );
    }
  });

  it.each(["color-glass-plate", "color-grouped"] as const)(
    "keeps the arc at 3:1 on %s across the scale",
    (surface) => {
      const behind = channelsFromHex(TOKENS[surface]);
      if (!behind) throw new Error(`${surface} must be hex`);
      for (let tenths = 0; tenths <= 100; tenths += 1) {
        const arc = channelsFromHex(communityRatingColor(tenths / 10));
        if (!arc) throw new Error("not hex");
        expect(contrastRatio(arc, behind)).toBeGreaterThanOrEqual(3);
      }
    },
  );
});
