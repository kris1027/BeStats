# AGENTS.md — the UI foundation

Every shared piece of interface lives here. The token values live in `packages/core/src/tokens.ts`, the only file allowed to hold a colour value (spec 0039); the web reads them from the generated [`app/tokens.generated.css`](../app/tokens.generated.css), which [`app/globals.css`](../app/globals.css) imports. Governed by spec [0004](../../../docs/specs/0004-design-system-and-ui-foundation/index.md), whose `rationale.md` holds the original token inventory and the contrast audit.

**The UI reference is the shipped interface**: since spec 0038 that is the home page, `/privacy`, `/terms` and the 404 on the web, and the mobile app. Reuse existing components and patterns; a screen with no precedent gets its layout described in its plan and approved before it is built (root AGENTS.md section 3).

## The plate rule

A glass surface on its own is close to invisible over artwork. Near white text on the bare glass gradient over a light poster measures 1.59:1.

So: **plate first, then glass, then rim.** Off artwork the plates are frosted: see-through enough to show the page background, and always blurred so it stays soft behind the text. Anything over artwork sits inside `plate-solid`, which makes every plate in it opaque again. A new surface over artwork goes in a `plate-solid` slot rather than choosing its own plate.

The rule is enforced by the component that owns a glass surface (`GlassPill`, the only one left on the web), never by the `glass` utility itself. If you write `glass` without a `glass-plate-*` alongside it, you are opting out of legibility on purpose.

## Tokens and utilities

The values come from core's `tokens.ts` through `app/tokens.generated.css` (run `pnpm tokens` after a change): `@theme` (colours, radii and blurs, which become real utilities such as `text-rating-tmdb` and `rounded-panel`) and `:root` (the frosts, page strengths, the web's two gradients and the shadow). `app/globals.css` keeps only web behaviour: the font, the transparency fallbacks, the `@utility` definitions and the base layer.

- **Three colours carry meaning and nothing else may borrow them**: `--color-rating-tmdb` amber is always a community rating, TMDB's or, on a game, IGDB's (spec 0025, AC-4), `--color-score-personal` cyan is always the user's own score, `--color-status-planned` green is always Planned. One deliberate exception, chosen by the owner on 2026-10-11: the selected navbar tab (`glass-selected-personal`) is lit in the personal cyan. The page background has its own warm tokens (`--color-page-*`, with their strengths in `--page-*-alpha`), which are for the background and the landing's glows and orbs only; no surface or text may use them, and its amber blob is not the rating amber. The focus ring deliberately uses none of them.
- **Five plates**, each a frosted colour plus its blur: `glass-plate` for controls and badges (65%, 12px), `glass-plate-panel` for panels (60%, 20px), `glass-plate-sheet` for the dialog and menu sheet over their dimming backdrop (75%, 24px), `glass-plate-float` for what floats with no backdrop, the popover, quick search panel and toasts (90%, 24px), and `glass-plate-score` for the personal score badge (65%, 12px). The opacities are the `--frost-*` tokens; `packages/core/src/tokens-contrast.test.ts` recomputes 4.5:1 for every text colour over each plate's worst background, so lower one only if that still passes. The web now paints only `glass-plate` (spec 0039 pruned the rest); the app draws all four roles from core's `PLATE_ROLES`. `prefers-reduced-transparency: reduce`, `prefers-contrast: more` and a browser without `backdrop-filter` get opaque plates and no blur. The selected utilities always paint the solid plate (`--glass-plate-solid`). The glass gradient's sheen tops out at 12% white; brightening it costs the frosted plates their contrast.
- **Surface utilities**: `plate-solid` (opaque plates and no blur for the element and everything inside it), `glass` (plate plus gradient plus rim), `glass-selected` (the brighter active variant), `glass-selected-personal` (the selected navbar tab, tinted from the personal score cyan, with `text-on-personal` dark text for contrast), `plate-rim` (plate and rim, no gradient, for surfaces that should read as an absence: the missing poster tile and the skeletons, which also carry `plate-solid`, because a rim shows through a frosted plate), `rim` (the bare gradient stroke over artwork). Pick the rim colour with `glass-rim` or `glass-rim-score`.
- `rim` masks its own padding box out, so it clips everything the element paints. It belongs on an empty decorative overlay, never on an element with content or a background of its own.
- The rim uses the two layer background technique: plate gradient on `padding-box`, rim gradient on `border-box`, over a transparent 1.5px border. Not `border-image`, which ignores `border-radius`.
- **No component writes a colour literal.** [`design-tokens-boundary.test.ts`](../design-tokens-boundary.test.ts) walks the repository and fails the suite if a token hex, a Geist reference, or a dark variant appears outside core's `tokens.ts` and the generated CSS, in the shape [`security-boundary.test.ts`](../security-boundary.test.ts) already established for the service role key.

## Conventions

- **No Client Components.** Every component here is a Server Component, and `app/no-client-components.test.ts` fails if the layout, a page or the 404 reaches a `"use client"` module (spec 0038, AC-5). Adding one is a decision, not a convenience.
- **Focus** is a 2px `#F6F7F8` outline at 2px offset on `:focus-visible` only, driven by `--color-ring` in the base layer. Do not restate it per component.
- **Backdrop blur** comes with the plate utilities (`--blur-control`, `--blur-panel`, `--blur-overlay`, no saturation), so never add `backdrop-blur-*` to a frosted surface yourself.
- **Touch targets** are 44px on mobile; a control drawn smaller carries `hit-area` instead (root AGENTS.md section 3). One accepted exception: the footer's `kris1027` credit link has a 36px tap area, because 44px would mean taking taps from the legal links above it.
- **Images** are plain `<img>` tags with explicit width and height (the app icon through `AppIcon`, the TMDB and IGDB logos), since the site has no image optimizer. Never invent a placeholder image or placeholder metadata.

## Layout

- `layout/site-header.tsx` is the slim header: the app icon and the `SITE_NAME` wordmark linking to `/`.
- `layout/site-footer.tsx` renders under every route from the root layout and reads no request state. It is flat (no glass, no border) and carries no email address: links to `/privacy` and `/terms`, the TMDB logo with `TMDB_ATTRIBUTION`, the IGDB credit with `IGDB_ATTRIBUTION`, and the credit line (`CREDIT_LINE_PREFIX`, then `OPERATOR_HANDLE` linking to `OPERATOR_GITHUB_URL`), all from `packages/core/src/legal/`.
- `layout/page-background.tsx` (rendered first in `<body>`) is the static background: fixed at `-z-10`, `aria-hidden`, `pointer-events-none`, its layers plain CSS utilities in paint order (`page-gradient`, the `page-blob-*` layers, `page-stripes`, `page-wash`, `page-vignette`, `page-grain`), with no motion. [`app/page-background-contrast.test.ts`](../app/page-background-contrast.test.ts) holds `text-muted-foreground` at 4.5:1 over its brightest pixel, so raising a `--page-*-alpha` fails there first. Nothing may paint an opaque full page background over it.
- `store-pills.tsx` renders the two store pills from `STORE_LINKS` in `@bestats/core/store-links`: a `<span>` reading "Coming soon" while it is `null`, a link once it holds both URLs. It is the only switch; no env var, no flag.
- `glass-pill.tsx` (`GlassPill`) is the one glass surface, neutral only on the web (the personal score tone lives in the mobile app); a new pill reuses it rather than re-deriving it.
- `app-icon.tsx` (`AppIcon`) draws `public/app-icon.png` for the home page and the header; `text-link.ts` (`TEXT_LINK_CLASS`) is the quiet link look the footer and the 404 share.
- `components/legal/` holds the reading column and helpers `/privacy` and `/terms` share; use `LEGAL_LINK_CLASS` for any link in legal text (spec 0017).

## Checking your work

Tests here cover roles, visible text, links and focus. `pnpm test` runs them, with `app/glass-contrast.test.ts` (the opaque fallbacks) and `app/page-background-contrast.test.ts` (each page layer pinned to its tokens); the contrast itself is proved in core's `tokens-contrast.test.ts`.

_Drafted by /sync from the introducing change, worth a quick human pass._
