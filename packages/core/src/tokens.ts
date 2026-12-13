import { mix, oklchToHex, rgbaCss } from "./color/oklch.ts";

/**
 * The design tokens, written once for both apps (spec 0039). The mobile app
 * imports this file directly, and `pnpm tokens` writes the web's
 * `apps/server/app/tokens.generated.css` from it, so this is the only hand
 * written file that may hold a colour value (`design-tokens-boundary.test.ts`).
 * `tokens.test.ts` fails while the web's copy is stale, and
 * `tokens-contrast.test.ts` fails when a change here costs text its 4.5:1.
 *
 * One palette, no light theme (spec 0004, AC-1): every screen is drawn on
 * pure black, so a light palette would be a half maintained theme nothing
 * renders. Imports carry `.ts` because `pnpm tokens` runs this through plain
 * `node`, which does not resolve extensionless paths.
 */
export const TOKENS = {
  /*
   * The semantic colours, on the black palette (spec 0004, AC-4).
   */
  "color-background": "#000000",
  "color-foreground": "#f6f7f8",
  "color-card": "#101416",
  /*
   * The flat grouped surface: content panels (Facts, notices, skeletons) and
   * every native grouped list, the iOS dark grouped cell grey, so Account's
   * SwiftUI `Form` and the app's own panels read as one material
   * (prompts/mobile-grouped-surfaces.md, decision 1).
   */
  "color-grouped": "#1c1c1e",
  "color-popover": "#090a0d",
  "color-popover-foreground": "#f6f7f8",
  "color-primary": "#f6f7f8",
  "color-secondary": "#17181a",
  "color-muted": "#17181a",
  "color-muted-foreground": "#a8adbc",
  /*
   * The original designs drew no error state, so this red carries no product
   * meaning and is not one of the three meaning colours. The first pick,
   * `#F87171`, measured 3.90:1 against the brightest point of the glass
   * gradient over the control plate, which fails AA for body text. Raised to
   * the nearest lighter red that clears it at 4.67:1 (spec 0004, AC-7).
   */
  "color-destructive": "#fb8a8a",
  "color-border": "rgb(255 255 255 / 12%)",
  /*
   * Focus is near white, deliberately not the cyan. All three saturated
   * colours carry meaning and AGENTS.md section 9 needs personal and
   * community ratings kept distinct, so spending cyan on focus would erode
   * exactly that distinction. Near white is also the only colour guaranteed
   * visible over black, over glass and over arbitrary poster artwork
   * (spec 0004, AC-6).
   */
  "color-ring": "#f6f7f8",

  /*
   * The three colours that carry meaning (packages/core/AGENTS.md, Design rules): the
   * community rating scale, cyan for the personal score, green for Planned.
   * Nothing else may borrow them. A community rating blends from
   * `rating-low` through the `rating-tmdb` amber to `rating-high` by its
   * value (`communityRatingColor`, prompts/community-rating-scale.md): the
   * red is not `destructive`, so a low score never reads as an error, and
   * the green (`oklch(0.79 0.21 145)`, owner's call 2026-12-13: a true green,
   * not yellow-green) sits 25 degrees of hue from the teal Planned and far
   * from the cyan score.
   */
  "color-rating-low": "#f2655a",
  "color-rating-tmdb": "#ffc526",
  "color-rating-high": "#4cdc5c",
  "color-score-personal": "#50c6e5",
  "color-status-planned": "#29cea3",
  "color-status-planned-mark": "#06251d",
  /*
   * Text on the cyan selected tab (`glass-selected-personal`). Near white on
   * the cyan measures under 3:1, so the label goes dark, as the Planned check
   * does on its green: 6.3:1 at the gradient's darkest stop.
   */
  "color-text-on-personal": "#04161c",

  /* Text greys, beyond the semantic set. */
  "color-text-label": "#e2e5ef",
  "color-text-link": "#d7d9e0",
  "color-text-secondary": "#ced1dc",
  "color-text-legend": "#a5adb3",

  /*
   * The app icon's and launch lockup's bars and wordmark, white on the black
   * background (prompts/mobile-app-icon-launch.md at v0.0.105, decision 5). The design
   * is pure black and white, so this is not the near white foreground. Brand
   * mark only: no text or surface may borrow it.
   */
  "color-brand-mark": "#ffffff",

  /*
   * The opaque plates painted under every glass surface. Glass alone over a
   * light poster drops near white text to 1.59:1, so the plate is doing the
   * legibility work, not the gradient (spec 0004, AC-5).
   */
  "color-glass-plate": "#101416",
  "color-glass-plate-panel": "#08090c",
  "color-glass-plate-sheet": "#090a0d",
  "color-glass-plate-score": "#0c1419",

  /*
   * The page background (prompts/warm-page-background.md at v0.0.105): the warm
   * gradient's three stops, the three blobs, the pinstripe, the wash and the
   * vignette's edge, all the design file's own values. Page background
   * only: no surface or text may use them, and the amber blob is not the
   * TMDB rating amber. Each one's strength is a `page-*-alpha` below.
   */
  /*
   * The app's ambient background (prompts/ambient-background.md, from the
   * design's Media Detail 1b `ambient()` layer): a near-black base every
   * screen sits on, and two neutral glows for the screens that have no
   * title artwork to wash behind them. The glow hues stay clear of the
   * three meaning colours (rating scale, cyan score, teal Planned).
   */
  "color-ambient-base": "#0b0b0e",
  "color-ambient-glow-a": "oklch(0.55 0.06 255)",
  "color-ambient-glow-b": "oklch(0.5 0.05 300)",
  "color-page-top": "oklch(0.3 0.12 22)",
  "color-page-mid": "oklch(0.16 0.05 20)",
  "color-page-deep": "oklch(0.1 0.01 40)",
  "color-page-blob-red": "oklch(0.45 0.18 25)",
  "color-page-blob-amber": "oklch(0.78 0.14 75)",
  "color-page-blob-deep": "oklch(0.32 0.13 18)",
  "color-page-stripe": "#ffffff",
  "color-page-wash": "#0b0807",
  "color-page-shade": "#050302",

  /*
   * The corner scale, as final values: the card radius and the steps the
   * web once worked out with `calc()` from it (0.6, 0.8, 1 and 1.4 times).
   * Panels and sheets sit above the card radius.
   */
  radius: "0.75rem",
  "radius-sm": "0.45rem",
  "radius-md": "0.6rem",
  "radius-lg": "0.75rem",
  "radius-xl": "1.05rem",
  "radius-panel": "1.5rem",

  /*
   * The frosted plates' blur, by surface size (prompts/frosted-glass.md at v0.0.105,
   * decision 6): a small control needs less to soften what moves behind it
   * than a panel or an overlay floating over content. No saturation
   * adjustment, so the contrast suite's composite stays the real one.
   */
  "blur-control": "12px",
  "blur-panel": "20px",
  "blur-overlay": "24px",

  /*
   * How opaque each frosted plate is (prompts/frosted-glass.md at v0.0.105). Every text
   * colour on that surface must keep 4.5:1 over the worst pixel that can sit
   * behind it: the page background's brightest stack for controls, panels
   * and the score, and bare white for a float, which can land on a poster.
   * `tokens-contrast.test.ts` recomputes all of it from this file, so
   * lowering one of these fails the suite rather than the reader.
   */
  "frost-control": "65%",
  "frost-panel": "60%",
  "frost-float": "90%",
  "frost-score": "65%",

  /*
   * The page background's strengths (prompts/warm-page-background.md at v0.0.105,
   * decision 6). The blobs and stripe are the design's; the wash is darker
   * than the design, so the brightest pixel the layers can stack to keeps
   * `color-muted-foreground` at 4.5:1 (`tokens-contrast.test.ts`).
   */
  "page-blob-red-alpha": "60%",
  "page-blob-amber-alpha": "30%",
  "page-blob-deep-alpha": "60%",
  "page-stripe-alpha": "4.5%",
  "page-wash-alpha": "60%",
  "page-shade-alpha": "75%",
  "page-grain-alpha": "7%",

  /*
   * The ambient background's strengths (prompts/ambient-background.md): the
   * glows' centres, the artwork wash's breathing range and the grain. The
   * design breathes the wash from 32% to 46%, but over white artwork muted
   * text then falls to 1.7:1, so the wash keeps the design's ratio and tops
   * out at 20%, where it still holds 4.5:1 over pure white
   * (`tokens-contrast.test.ts`).
   */
  "ambient-glow-a-alpha": "38%",
  "ambient-glow-b-alpha": "45%",
  "ambient-wash-low-alpha": "14%",
  "ambient-wash-high-alpha": "20%",
  "ambient-grain-alpha": "6%",

  /*
   * The detail page hero's fade (prompts/media-detail-redesign.md, decision
   * 5): the title, meta line and chips sit over the artwork's lower part,
   * where the background colour covers it at this strength, so every text
   * colour keeps 4.5:1 over a pure white artwork pixel
   * (`tokens-contrast.test.ts`).
   */
  "hero-fade-alpha": "85%",
} as const;

/** A token's name, the key both apps read it by. */
export type TokenName = keyof typeof TOKENS;

/*
 * The token kinds, told apart by name prefix, so a caller asking for a
 * length or an opacity cannot be handed a colour: the compiler refuses it
 * rather than a regex at run time (AGENTS.md, Commands and repo facts: the
 * token rule). `tokens.test.ts` checks each value is written in its kind's
 * form, and that every token is exactly one kind.
 */

/** A colour token: hex, `rgb()` or `oklch()`. */
export type ColorTokenName = Extract<TokenName, `color-${string}`>;

/** A length token in `rem` or `px`: the corner scale and the blurs. */
export type LengthTokenName = Extract<
  TokenName,
  "radius" | `radius-${string}` | `blur-${string}`
>;

/** A percentage token: a plate's frost or a page layer's strength. */
export type FractionTokenName = Extract<
  TokenName,
  | `frost-${string}`
  | `page-${string}-alpha`
  | `hero-${string}-alpha`
  | `ambient-${string}-alpha`
>;

/**
 * Each oklch colour as sRGB hex, for React Native, which cannot draw oklch.
 * Computed here rather than written, so the page colours exist once.
 */
export const TOKENS_SRGB: Partial<Record<TokenName, string>> =
  Object.fromEntries(
    Object.entries(TOKENS).flatMap(([name, value]) => {
      const hex = oklchToHex(value);
      return hex ? [[name, hex]] : [];
    }),
  );

/** A glass gradient: its CSS angle and its stops, `at` from 0 to 1. */
export type GlassGradient = {
  angle: number;
  stops: readonly { color: string; at: number }[];
};

/**
 * A gradient as CSS, each position rounded to two decimals so the output is
 * deterministic (`0.45 * 100` is not exactly 45). The web's generated
 * stylesheet and the app's `backgroundImage` both take this form, so the one
 * writer keeps the two apps' sheens identical (AGENTS.md section 3; Commands
 * and repo facts, the token rule).
 */
export function gradientCss({ angle, stops }: GlassGradient): string {
  const parts = stops.map(
    ({ color, at }) => `${color} ${Number((at * 100).toFixed(2))}%`,
  );
  return `linear-gradient(${angle}deg, ${parts.join(", ")})`;
}

const cyan = TOKENS["color-score-personal"];

/**
 * The glass gradients and shadow. The web paints `glass` and `glass-rim`
 * (`WEB_GRADIENTS` in `scripts/tokens.ts`); the app redraws all five
 * natively. The sheen's top stop is 12% white, two thirds of the original
 * 18% (prompts/frosted-glass.md at v0.0.105, decision 9): over a see-through plate the
 * sheen costs more contrast than the plate does, so a softer sheen is what
 * lets the plates go frosted at all. The two cyan gradients are mixed from
 * the score cyan, so it is written once.
 */
export const GLASS = {
  gradients: {
    glass: {
      angle: 169,
      stops: [
        { color: "rgb(255 255 255 / 0.12)", at: 0 },
        { color: "rgb(213 217 241 / 0.037)", at: 0.45 },
        { color: "rgb(179 188 216 / 0.067)", at: 1 },
      ],
    },
    "glass-selected": {
      angle: 172,
      stops: [
        { color: "rgb(255 255 255 / 0.38)", at: 0 },
        { color: "rgb(239 242 255 / 0.18)", at: 0.52 },
        { color: "rgb(255 255 255 / 0.26)", at: 1 },
      ],
    },
    /*
     * The selected personal tab: the selected sheen tinted from the score
     * cyan, so the lit tab reads in the colour of the user's own star. The
     * stops stay translucent, so the plate and rim still show through; at
     * 80% the darkest stop keeps `color-text-on-personal` at 6.3:1.
     */
    "glass-selected-personal": {
      angle: 172,
      stops: [
        {
          color: rgbaCss(mix(mix(cyan, 0.7, "white"), 0.95, "transparent")),
          at: 0,
        },
        { color: rgbaCss(mix(cyan, 0.8, "transparent")), at: 0.52 },
        {
          color: rgbaCss(mix(mix(cyan, 0.85, "white"), 0.9, "transparent")),
          at: 1,
        },
      ],
    },
    "glass-rim": {
      angle: 166,
      stops: [
        { color: "rgb(255 255 255 / 0.62)", at: 0 },
        { color: "rgb(255 255 255 / 0.1)", at: 0.42 },
        { color: "rgb(226 233 255 / 0.26)", at: 1 },
      ],
    },
    /* The personal score badge is the one surface with a coloured rim. */
    "glass-rim-score": {
      angle: 166,
      stops: [
        { color: rgbaCss(mix(cyan, 0.65, "transparent")), at: 0 },
        { color: rgbaCss(mix(cyan, 0.65, "transparent")), at: 1 },
      ],
    },
  },
  /*
   * `feDropShadow dy=5 stdDeviation=5` in the original designs. An SVG
   * standard deviation of 5 is roughly a 10px CSS blur radius.
   */
  shadow: "0 5px 10px rgb(6 10 25 / 0.22)",
} as const satisfies {
  gradients: Record<string, GlassGradient>;
  shadow: string;
};

/**
 * The plates (packages/core/AGENTS.md, Design rules): each role's colour, the
 * opacity it frosts at and the blur that comes with it. The app draws from
 * this table and `tokens-contrast.test.ts` proves each role from it, so the
 * two read one list.
 */
export const PLATE_ROLES = {
  control: {
    color: "color-glass-plate",
    frost: "frost-control",
    blur: "blur-control",
  },
  panel: {
    color: "color-glass-plate-panel",
    frost: "frost-panel",
    blur: "blur-panel",
  },
  float: {
    color: "color-glass-plate-sheet",
    frost: "frost-float",
    blur: "blur-overlay",
  },
  score: {
    color: "color-glass-plate-score",
    frost: "frost-score",
    blur: "blur-control",
  },
} as const satisfies Record<
  string,
  { color: ColorTokenName; frost: FractionTokenName; blur: LengthTokenName }
>;

/** A plate role's name. */
export type PlateRole = keyof typeof PLATE_ROLES;
