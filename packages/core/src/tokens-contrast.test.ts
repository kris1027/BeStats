import { describe, expect, it } from "vitest";

import {
  channelsFromHex,
  channelsFromOklch,
  contrastRatio as contrast,
  relativeLuminance as luminance,
  type Rgb,
  TEXT_CONTRAST,
} from "./color/contrast";
import { parseColor } from "./color/oklch";
import {
  GLASS,
  PLATE_ROLES,
  type PlateRole,
  TOKENS,
  type TokenName,
} from "./tokens";

/**
 * covers: spec 0039, AC-7
 *
 * Every text colour keeps 4.5:1 over the worst pixel that can sit behind it,
 * checked once, here, from the values in `tokens.ts` alone. The frosted
 * plates trade opacity for legibility, and the trade is only safe at these
 * values, so lowering a frost value, brightening a sheen or a page
 * background stop, or darkening a text colour fails this suite rather than
 * on someone's screen. Composited in gamma encoded sRGB, the way browsers,
 * UIKit and Skia blend.
 */

/** A colour token's channels, from hex or oklch. */
function rgb(name: TokenName): Rgb {
  const value = TOKENS[name];
  const channels = channelsFromHex(value) ?? channelsFromOklch(value);
  if (!channels) throw new Error(`${name} is not a readable colour`);
  return channels;
}

/** A percentage token (`frost-panel: 60%`) as 0 to 1. */
function fraction(name: TokenName): number {
  const match = /^([\d.]+)%$/.exec(TOKENS[name]);
  if (!match) throw new Error(`${name} is not a percentage`);
  return Number(match[1]) / 100;
}

function over(top: Rgb, alpha: number, bottom: Rgb): Rgb {
  return top.map((c, i) => c * alpha + bottom[i] * (1 - alpha)) as Rgb;
}

/** The overlay blend at its brightest source, white, at `a` opacity. */
function brightestOverlay(a: number, bottom: Rgb): Rgb {
  return bottom.map((b) => {
    const blended = b <= 0.5 ? 2 * b : 1;
    return b + a * (blended - b);
  }) as Rgb;
}

/** A gradient's stops as colour and alpha, from `GLASS`. */
function stops(name: keyof typeof GLASS.gradients) {
  return GLASS.gradients[name].stops.map(({ color }) => {
    const { r, g, b, a } = parseColor(color);
    return { color: [r / 255, g / 255, b / 255] as Rgb, alpha: a };
  });
}

const WHITE: Rgb = [1, 1, 1];

/**
 * An upper bound on the page background's brightest pixel, as the plates
 * see it: its brightest base stop, every blob at its full centre alpha
 * stacked where it brightens, a stripe, the wash that covers the whole
 * screen, then the grain at its strongest (taken as plain white over). The
 * vignette only darkens, so leaving it out keeps the bound safe.
 */
const PEAK = (() => {
  const base = [rgb("color-page-top"), rgb("color-page-mid")].sort(
    (a, b) => luminance(b) - luminance(a),
  )[0];
  const blobs = (
    [
      ["color-page-blob-red", "page-blob-red-alpha"],
      ["color-page-blob-amber", "page-blob-amber-alpha"],
      ["color-page-blob-deep", "page-blob-deep-alpha"],
    ] as const
  ).reduce<Rgb>((pixel, [color, alpha]) => {
    const lit = over(rgb(color), fraction(alpha), pixel);
    return luminance(lit) > luminance(pixel) ? lit : pixel;
  }, base);
  const striped = over(
    rgb("color-page-stripe"),
    fraction("page-stripe-alpha"),
    blobs,
  );
  const washed = over(
    rgb("color-page-wash"),
    fraction("page-wash-alpha"),
    striped,
  );
  return over(WHITE, fraction("page-grain-alpha"), washed);
})();

/** Every text colour a plate can carry. */
const TEXT: TokenName[] = [
  "color-foreground",
  "color-text-secondary",
  "color-text-label",
  "color-text-link",
  "color-muted-foreground",
  "color-destructive",
];

/**
 * What can sit behind each role. Panels, controls and the score sit on the
 * page; a float (the toast) lands on screen content, artwork included, with
 * no dimming at all, so its worst case is bare white.
 */
const ROLES: { role: PlateRole; behind: Rgb; text: TokenName[] }[] = [
  { role: "control", behind: PEAK, text: TEXT },
  { role: "panel", behind: PEAK, text: TEXT },
  { role: "float", behind: WHITE, text: TEXT },
  {
    role: "score",
    behind: PEAK,
    text: ["color-score-personal", "color-foreground"],
  },
];

/** The weakest contrast of any text on the surface, at any sheen stop. */
function weakest(
  plate: Rgb,
  opacity: number,
  behind: Rgb,
  text: TokenName[],
  sheen: keyof typeof GLASS.gradients = "glass",
): number {
  const base = over(plate, opacity, behind);
  return Math.min(
    ...stops(sheen).flatMap(({ color, alpha }) =>
      text.map((t) => contrast(rgb(t), over(color, alpha, base))),
    ),
  );
}

describe("plates keep AA text over their worst background", () => {
  for (const { role, behind, text } of ROLES) {
    const { color, frost } = PLATE_ROLES[role];
    it(`keeps every ${role} text colour at 4.5:1 frosted`, () => {
      expect(
        weakest(rgb(color), fraction(frost), behind, text),
      ).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    });
    it(`keeps every ${role} text colour at 4.5:1 opaque`, () => {
      expect(weakest(rgb(color), 1, behind, text)).toBeGreaterThanOrEqual(
        TEXT_CONTRAST,
      );
    });
  }

  it("keeps near white text on the selected sheen, whose plate stays solid", () => {
    expect(
      weakest(
        rgb("color-glass-plate"),
        1,
        PEAK,
        ["color-foreground"],
        "glass-selected",
      ),
    ).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("keeps the cyan tab's dark text at every stop of its sheen", () => {
    expect(
      weakest(
        rgb("color-glass-plate"),
        1,
        PEAK,
        ["color-text-on-personal"],
        "glass-selected-personal",
      ),
    ).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("bounds the background's peak below the brightest page colour", () => {
    expect(luminance(PEAK)).toBeLessThan(
      luminance(rgb("color-page-blob-amber")),
    );
  });
});

describe("flat grouped surfaces keep AA text", () => {
  // prompts/mobile-grouped-surfaces.md, AC-6: opaque, so the fill alone is
  // what sits behind the text.
  it.each(TEXT)("keeps %s at 4.5:1 on color-grouped", (text) => {
    expect(contrast(rgb(text), rgb("color-grouped"))).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    );
  });
});

describe("page background", () => {
  const BLOBS = (["red", "amber", "deep"] as const).map((name) => ({
    rgb: rgb(`color-page-blob-${name}`),
    alpha: fraction(`page-blob-${name}-alpha`),
  }));

  /** Every combination of blobs, in paint order, none included. */
  const BLOB_MIXES = Array.from({ length: 2 ** BLOBS.length }, (_, mask) =>
    BLOBS.filter((_, i) => mask & (1 << i)),
  );

  const STOPS = (
    ["color-page-top", "color-page-mid", "color-page-deep"] as const
  ).map(rgb);

  function stack(stop: Rgb, blobs: typeof BLOBS): Rgb {
    let pixel = stop;
    for (const blob of blobs) pixel = over(blob.rgb, blob.alpha, pixel);
    pixel = over(
      rgb("color-page-stripe"),
      fraction("page-stripe-alpha"),
      pixel,
    );
    pixel = over(rgb("color-page-wash"), fraction("page-wash-alpha"), pixel);
    return brightestOverlay(fraction("page-grain-alpha"), pixel);
  }

  /**
   * The brightest pixel the layers can stack to: any gradient stop, any mix
   * of the drifting blobs, a stripe, the wash and the grain at its brightest
   * noise. The vignette only darkens, so it is left out.
   */
  const WORST = STOPS.flatMap((stop) =>
    BLOB_MIXES.map((blobs) => stack(stop, blobs)),
  ).reduce((a, b) => (luminance(b) > luminance(a) ? b : a));

  it("keeps muted text at 4.5:1 over the brightest pixel the layers reach", () => {
    expect(
      contrast(rgb("color-muted-foreground"), WORST),
    ).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });
});

describe("ambient background", () => {
  // prompts/ambient-background.md, R6: text sits straight on the ambient
  // background, so muted text keeps 4.5:1 over the brightest pixel its
  // layers stack to. The vignette only darkens, so it is left out.
  const base = rgb("color-ambient-base");
  const grain = (pixel: Rgb) =>
    brightestOverlay(fraction("ambient-grain-alpha"), pixel);
  // Each glow at its centre. Their centres sit half a screen apart (top
  // left and lower right, drifting a tenth of their size), so one's centre
  // only ever meets the other's faded edge.
  const GLOW_A = grain(
    over(rgb("color-ambient-glow-a"), fraction("ambient-glow-a-alpha"), base),
  );
  const GLOW_B = grain(
    over(rgb("color-ambient-glow-b"), fraction("ambient-glow-b-alpha"), base),
  );
  // A title page's wash at its brightest breath over pure white artwork.
  const WASH = grain(over(WHITE, fraction("ambient-wash-high-alpha"), base));

  it.each([
    ["the first glow", GLOW_A],
    ["the second glow", GLOW_B],
    ["the artwork wash", WASH],
  ] as const)("keeps muted text at 4.5:1 over %s", (_, pixel) => {
    expect(
      contrast(rgb("color-muted-foreground"), pixel),
    ).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });
});

describe("detail page hero", () => {
  // prompts/media-detail-redesign.md, AC-8: the worst artwork under the
  // title block is pure white, covered by the background at the fade's
  // strength.
  const WHITE: Rgb = [1, 1, 1];
  const UNDER_TITLE = over(
    rgb("color-ambient-base"),
    fraction("hero-fade-alpha"),
    WHITE,
  );
  it.each(["color-foreground", "color-text-secondary"] as const)(
    "keeps %s at 4.5:1 over the faded artwork",
    (text) => {
      expect(contrast(rgb(text), UNDER_TITLE)).toBeGreaterThanOrEqual(
        TEXT_CONTRAST,
      );
    },
  );
});
