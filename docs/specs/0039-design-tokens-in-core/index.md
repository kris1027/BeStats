# 0039. Design tokens live in core: one typed source in `packages/core`, a generated CSS file for the web

**Date**: 2026-12-01
**Status**: Accepted

**Amended**: 2026-12-13. Two colour tokens join `tokens.ts`, `color-rating-low` and `color-rating-high`, and `src/rating-scale.ts` (`communityRatingColor`) blends a community rating through them and `color-rating-tmdb` by its value. It is pure, reads only `TOKENS`, and writes no colour literal. See the meaning colours line below and [prompts/community-rating-scale.md](../../../prompts/community-rating-scale.md).

**Amended**: 2026-12-13, same PR. The app's Immersive title pages and ambient background add tokens: `hero-fade-alpha` (the hero's fade into the page, held at 4.5:1 for hero text), and `color-ambient-base` with the two ambient glow colours and the `ambient-*-alpha` strengths ([prompts/media-detail-redesign.md](../../../prompts/media-detail-redesign.md), [prompts/ambient-background.md](../../../prompts/ambient-background.md)). `FractionTokenName` widens to the `hero-*-alpha` and `ambient-*-alpha` names, and `tokens-contrast.test.ts` checks text over each glow and the wash. The score plate (`color-glass-plate-score`, `frost-score`, `glass-rim-score` and the `score` entry of `PLATE_ROLES`) is deleted, since every score is now a ring ([prompts/score-ring-everywhere.md](../../../prompts/score-ring-everywhere.md)).

## Summary

The colours, corner sizes, blurs and glass paint that both apps draw with move out of the web's `globals.css` into a hand written TypeScript file in `packages/core` (scope feature M3). The mobile app imports that file directly, and `pnpm tokens` writes a small CSS file from it that the three web pages import. Tokens and web styles that neither app reads any more are deleted in the same move. Both apps must look exactly the same afterwards.

Reasoning, options and the token inventory: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As the owner, I want the design values written once, in the package both apps share, so the mobile app (now the product) no longer depends on a web stylesheet that is shrinking and will move again (scope M5).
- As the owner, I want a change to a token to fail the tests when the web's copy is stale, so the two apps never drift a shade apart.
- As someone using either app, I want nothing to look different after the move.

**Acceptance criteria** (the contract):
- **AC-1**: `packages/core/src/tokens.ts` is the one hand written source of every shared design value: colours, the radius scale, blurs, frost opacities, page background strengths, the glass gradients and the glass shadow. It imports only other files in core. Outside it, the only files that may hold a colour value are the generated `apps/web/app/tokens.generated.css` and the colour maths files and their tests that the boundary test already exempts (`design-tokens-boundary.test.ts`). `globals.css` loses its exemption.
- **AC-2**: `apps/web/app/globals.css` holds no token value. It imports `tokens.generated.css` and keeps only web behaviour: the Tailwind import, the next/font binding (`--font-sans`), `color-scheme: dark`, the reduced transparency and no `backdrop-filter` overrides, the derived `--frost-blur-*` variables, and the `@utility` rules the three pages and the 404 use. Every colour, gradient or shadow in those rules arrives as `var(--name)` from the generated file, and every former bare alias reference (`var(--background)`, `var(--ring)`, `var(--border)` and the rest) reads its `var(--color-*)` name, so the focus ring and scrims keep their colour.
- **AC-3**: `pnpm tokens` writes `apps/web/app/tokens.generated.css` from `@bestats/core/tokens`. A test in core fails while the committed file differs from what the script would write. `packages/core/src/tokens.generated.ts` is deleted, and nothing imports it.
- **AC-4**: The mobile app reads `@bestats/core/tokens` directly (`TOKENS`, `TOKENS_SRGB`, `GLASS`, `TokenName`). `TOKENS_SRGB` (each oklch colour as sRGB hex) is computed in core by a pure function, not generated. `token-vars.test.ts` fails when `src/global.css` misses a colour or radius token, or names one core no longer has.
- **AC-5**: Every kept token has exactly the value it had at `v0.0.107`: for each kept name, `TOKENS`, `TOKENS_SRGB` and `GLASS` equal the old generated copy. The one exception is `radius-sm`, `radius-md` and `radius-xl`, whose strings change from `calc()` to final rem values; those three match as resolved points (`lengthToken`). `/`, `/privacy`, `/terms`, the 404 and the Open Graph card look the same as before. On the iOS simulator, Home, a show page, a game page, Library, Account, a toast and the score sheet also look the same as before.
- **AC-6**: Pruned in the same change: every token neither app reads (the list in rationale.md, *Token inventory*, confirmed again by a search at build time), every `@utility` rule no web page uses, `font-mono` and `font-heading`, and shadcn's bare aliases (`--background`, `--foreground` and the rest). Core holds one name per value, the `color-*` name both apps already read.
- **AC-7**: One contrast suite in core (`packages/core/src/tokens-contrast.test.ts`) checks, from core values alone, that every text colour keeps 4.5:1 over each plate in `PLATE_ROLES` at its frost opacity over that plate's worst background (the computed page `PEAK` stack, or white for the float plate, as the mobile suite defines them today), that `color-text-on-personal` and near white text keep 4.5:1 under the selected sheens, and that the page background's brightest stack keeps `color-muted-foreground` at 4.5:1. Lowering a frost value or brightening a background stop fails it. The colour helpers live in `packages/core/src/color/`. The app suites keep only checks whose inputs are app specific, and drop checks of pruned surfaces.
- **AC-8**: The Open Graph card (`app/opengraph-image.tsx`) takes its colours from `@bestats/core/tokens`. `lib/seo/theme-tokens.ts` and its test are deleted, and the card is still prerendered.
- **AC-9**: `pnpm typecheck`, `pnpm lint`, `pnpm test` (core, web and mobile) and `pnpm build` pass, and the mobile app starts on the simulator after `expo start --clear`.

## Decision

**Chosen option**: Option 2: a typed TypeScript source in core, with a committed CSS file generated for the web.

`packages/core/src/tokens.ts` is the source both apps use. The mobile app imports it directly, and `pnpm tokens` writes the web's `tokens.generated.css` from it, which a drift test guards.

**Implementation skills**: `vitest` (`.agents/skills/vitest/`) for the moved and new suites · `expo-design-system` (`.agents/skills/expo-design-system/`) for the mobile theme wiring · `debug-nw` (`.agents/skills/debug-nw/`) if NativeWind stops picking up a variable.

## Design

### The core source: `packages/core/src/tokens.ts`

- `export const TOKENS = { ... } as const`: flat keys, the same names the generated copy uses today (`color-rating-tmdb`, `radius-panel`, `blur-control`, `frost-control`, `page-wash-alpha`, `radius`), each value written as it is in `globals.css` today (hex, `oklch(...)`, `rgb(... / 12%)`, `rem`, `px`, `%`). `export type TokenName = keyof typeof TOKENS`.
- The radius scale is written as final values, not `calc()`: `radius` `0.75rem`, `radius-sm` `0.45rem`, `radius-md` `0.6rem`, `radius-lg` `0.75rem`, `radius-xl` `1.05rem`, `radius-panel` `1.5rem`. These are the values the web's `calc()` produces today. `lengthToken` in the mobile app drops its `calc` branch.
- The reasoning comments in `globals.css` move with their values as comments above each group: the three meaning colours, the plates and the 1.59:1 measurement, the destructive red raised to 4.67:1, focus deliberately near white, the frost limits, the page background strengths and the softer 12% sheen.
- `export const GLASS = { gradients: { glass, "glass-selected", "glass-selected-personal", "glass-rim", "glass-rim-score" }, shadow }`, the same shape as today (`{ angle, stops: { color, at }[] }`). The two cyan gradients are built from `TOKENS["color-score-personal"]` with core's `mix` helper (the same `color-mix(in srgb, ...)` maths `scripts/tokens.ts` uses now), so the cyan is written once. Their output must equal today's stops (AC-5).
- `export const TOKENS_SRGB: Partial<Record<TokenName, string>>`: computed once at import from `TOKENS` with `oklchToHex`, holding only the oklch entries, the same shape as today.
- `export const PLATE_ROLES`: moved from `apps/mobile/src/components/glass/plate.tsx` (each role's colour, frost and blur token names), so the core contrast suite and the app read one table. Mobile imports it.
- Gradient stops keep the `rgb(r g b / a)` string form (the mobile suite and `Rim` parse it). `glass-rim-score` is `mix(color-score-personal, transparent, 65%)` at both stops and must come out `rgb(80 198 229 / 0.65)`. `glass-selected-personal` uses today's `color-mix` ratios from the web utility (70% with white at 0.95, 80% at 0.8, 85% with white at 0.9).
- **Imports use explicit `.ts` paths** (`./color/oklch.ts`) in `tokens.ts`, `color/*` and anything they import, because `pnpm tokens` runs the script with plain `node`, which strips types but does not resolve extensionless paths. This is the same pattern `scripts/app-links.ts` already uses (`allowImportingTsExtensions` is on). The file uses no enums or other syntax that type stripping rejects.

### Colour helpers: `packages/core/src/color/`

- `contrast.ts`: moved from `apps/web/lib/color/contrast.ts` with its test (`git mv`). Its `channelsFromOklch` is the one OKLab implementation. Any duplicate helper in the mobile app's contrast test is deleted in favour of it.
- `oklch.ts`: `oklchToHex` (built on `channelsFromOklch`, so the maths exists once), the colour parser, `mix` and `rgbaCss` (integer channels, alpha to 3 decimals), moved out of `packages/core/scripts/tokens.ts`. Pure maths with no `Intl`, so CI's Node 22 and local Node 24 agree.

### The generated web file: `apps/web/app/tokens.generated.css`

Written by `packages/core/scripts/tokens.ts` (`pnpm tokens`), never by hand, with a header line naming the script. The rule for where each token goes:

| Token name | Block | Why |
|---|---|---|
| `color-*`, `radius-*`, `blur-*` | `@theme` | Tailwind makes utilities from these namespaces (`text-text-secondary`, `rounded-panel`) |
| everything else (`radius`, `frost-*`, `page-*-alpha`) | `:root` | plain variables the `@utility` rules read |
| the `GLASS` gradients in `WEB_GRADIENTS` (`glass`, `glass-rim`) | `:root` as `--gradient-<name>: linear-gradient(<angle>deg, <stop> <at%>, ...)`, each position `Number((at * 100).toFixed(2))` so the output is deterministic | the glass and rim utilities paint it. The other three gradients are mobile only and are not emitted |
| `GLASS.shadow` | `:root` as `--glass-shadow-value` | the `glass-shadow` utility reads it (the name avoids Tailwind's `--shadow-*` namespace) |

`globals.css` imports it right after `@import "tailwindcss";`. In `biome.json`, the ignore entry for `packages/core/src/tokens.generated.ts` becomes `!apps/web/app/tokens.generated.css`. Tailwind v4 emits an `@theme` variable into the compiled CSS only where something references it, so mobile only tokens are absent from the web build output. That is expected, and no check may look for them there.

### What the web keeps in `globals.css`

`@import "tailwindcss"`, `@import "./tokens.generated.css"`, `@theme inline { --font-sans: var(--font-inter); }`, `:root { color-scheme: dark; --frost-blur-control: blur(var(--blur-control)); }`, the two frost override blocks reduced to the control pair the web still paints (`--frost-control: 100%`, `--frost-blur-control: none`), and the `@utility` rules the pages use: `glass`, `rim`, `glass-rim`, `glass-plate-frost`, `glass-plate`, `glass-shadow` and the `page-*` background rules. Their literal gradients become `var(--gradient-glass)`, `var(--gradient-glass-rim)` and `var(--glass-shadow-value)`.

### Value sourcing

| Action | Value produced or displayed | Source |
|---|---|---|
| `pnpm tokens` | every variable in `tokens.generated.css` | `TOKENS` and `GLASS` in `@bestats/core/tokens`, placed by the block rule above |
| Web pages render | colours, radii, blurs, gradients, shadow | the generated CSS variables. The `@utility` rules and the media query overrides stay in `globals.css` |
| Mobile theme (`TOKEN_VARS`, `tokenColor`, `lengthToken`) | colour and radius variables, lengths in points | `TOKENS` and `TOKENS_SRGB` from core. `REM` = 16 stays in the app |
| Mobile glass (`GlassPlate`, `Rim`, shadow) | sheen, rim gradients, shadow | `GLASS` from core |
| `TOKENS_SRGB` | sRGB hex for each oklch colour | derived: `oklchToHex(TOKENS[name])` in core |
| Cyan gradients in `GLASS` | the stops of `glass-selected-personal` and `glass-rim-score` | derived: `mix(TOKENS["color-score-personal"], ...)` with today's ratios |
| Open Graph card | background and text colours | `TOKENS["color-background"]`, `TOKENS["color-foreground"]`, `TOKENS["color-muted-foreground"]` from core, by plain import (the `"use cache"` file read scope goes) |
| Contrast suite | plate roles, worst backgrounds | `PLATE_ROLES` in core; `PEAK` computed from the page tokens and `WHITE`, as the mobile suite does today |
| Prune list | which tokens and utilities go | rationale.md *Token inventory*, rechecked by a search at build time |
| Baseline for AC-5 | the old values | the `v0.0.107` `tokens.generated.ts`, snapshot to the scratchpad before the change |

### Key invariants

- A colour, gradient or shadow value is written in exactly one hand written file, `packages/core/src/tokens.ts`.
- `tokens.ts` stays pure (`purity.test.ts`): no `process.env`, no framework import.
- The committed CSS always equals what `pnpm tokens` would write (drift test).
- The three meaning colours keep their rule (components/AGENTS.md): amber community rating, cyan personal score, green Planned. (Amended 2026-12-13: the community rating is now the red, amber, green scale `rating-low`, `rating-tmdb`, `rating-high`, blended by `communityRatingColor`; the rule now lives in `packages/core/AGENTS.md`, Design rules.)

### Security model

No change. This is static styling with no user data, no request and no secret.

### Critical test scenarios

- Happy path: change one hex in `tokens.ts` without running `pnpm tokens`, and the core drift test fails. Run it, and the test passes and the web picks the colour up. Verifies **AC-3**.
- Equivalence: a one off script compares the new `TOKENS`, `TOKENS_SRGB` and `GLASS` with the baseline snapshot for every kept name and finds zero differences. Verifies **AC-5**.
- Contrast: set `frost-control` to `40%` in a scratch run, and `tokens-contrast.test.ts` fails. Verifies **AC-7**.
- Boundary: write `#ff0000` into `globals.css` or a mobile component, and `design-tokens-boundary.test.ts` fails. Verifies **AC-1**.
- Mobile names: add a colour to `tokens.ts` without a `global.css` line, and `token-vars.test.ts` fails. Remove one from `tokens.ts` and leave its line, and it fails too. Verifies **AC-4**.
- Visual: before and after screenshots of the web pages, the OG card and the simulator screens match. Verifies **AC-5**, **AC-8**.

## Build plan

Tracer Bullet: each step is a small commit that builds and leaves both apps working. The new source sits beside the old generated copy until both apps read it, and only then does the old one go.

1. Snapshot the baseline: dump the current `TOKENS`, `TOKENS_SRGB` and `GLASS` to JSON in the scratchpad, and take screenshots of `/`, `/privacy`, `/terms`, a 404, `/opengraph-image` and the simulator screens listed in AC-5. Satisfies **AC-5**.
2. Move the colour maths into `packages/core/src/color/`: `contrast.ts` with its test (`git mv` from `apps/web/lib/color/`), then `oklch.ts` (`oklchToHex` rebuilt on `channelsFromOklch`, the parser, `mix`, `rgbaCss`, taken from `scripts/tokens.ts`), all with explicit `.ts` imports. Update the importers. Satisfies **AC-4**, **AC-7**.
3. Write `packages/core/src/tokens.ts` with the kept tokens only (inventory), the moved comments, `GLASS` with the derived cyan stops, the computed `TOKENS_SRGB`, and `PLATE_ROLES` moved from mobile. Run the equivalence script against the snapshot (radius-sm, -md and -xl compared as points). Satisfies **AC-1**, **AC-5**, **AC-6**.
4. Switch the mobile app to `@bestats/core/tokens`: `theme/token-vars.ts` (drop the `calc` branch), `components/glass/*` (import `PLATE_ROLES` from core), `scripts/brand-icons.mts`, `scripts/grain.mts` and the tests. Remove the `global.css` lines of pruned colours and radii, and make `token-vars.test.ts` check both directions; its `radius-2xl` and `calc()` cases change to a kept name and a plain rem value. Satisfies **AC-4**, **AC-6**.
5. Rewrite `packages/core/scripts/tokens.ts` to render `tokens.generated.css` from core (no CSS parsing left, `WEB_GRADIENTS`, rounded positions). In `src/tokens.test.ts`, delete the `readTokens`, `readGradient` and old parser cases, keep the three meaning colours check, and add the drift test. Swap the Biome ignore entry, and run `pnpm tokens`. Satisfies **AC-3**.
6. Switch the web: `globals.css` imports the generated file and drops every token block, its utilities read the generated variables, every bare alias reference becomes its `var(--color-*)` name, and the unused utilities, fonts, landing tokens and non control frost names go. `opengraph-image.tsx` imports core (no file read, no `"use cache"` scope), and `lib/seo/theme-tokens.ts` with its test is deleted. Delete `tokens.generated.ts`. Satisfies **AC-2**, **AC-6**, **AC-8**.
7. Build `packages/core/src/tokens-contrast.test.ts` from the token level checks: the mobile suite's plate, `PEAK`, `WHITE` and selected sheen checks, and the page background brightest stack check. Then settle each old suite. In `apps/mobile/src/theme/glass-contrast.test.ts`, delete what moved. In `apps/web/app/glass-contrast.test.ts`, keep only the fallback block check (reads `globals.css`, control pair only), and drop the grey ceiling, `SHEET_BACKDROP_DIM`, `DIMMED_WHITE` and the navbar region. In `apps/web/app/page-background-contrast.test.ts`, keep only the check that each `page-*` utility reads its `var(--color-page-*)` and `var(--page-*-alpha)`, and drop the landing glow and orb entries. Satisfies **AC-7**.
8. Update `design-tokens-boundary.test.ts`. Exempt `packages/core/src/tokens.ts`, `apps/web/app/tokens.generated.css`, `packages/core/src/color/*` and `tokens-contrast.test.ts`. Remove the `globals.css` and `tokens.generated.ts` exemptions. Point the "declares the product tokens" test at `TOKENS` in core (dropping `--blur-glass` and `--ring`). Add a check that `globals.css` reads no bare alias (`var(--background)` and the like). Keep the typeface and `color-scheme: dark` checks on `globals.css`. Update the comments that cite "globals.css is the only place a colour is written" in the files this change touches. Satisfies **AC-1**, **AC-2**.
9. Verify: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. Compare the web screenshots on `pnpm dev:docker` and the simulator screenshots (after `expo start --clear`) with step 1. Satisfies **AC-5**, **AC-9**.
10. `pnpm version:bump` as the last commit. Satisfies **AC-9**.

## Consequences

**Positive**:
- The mobile app, the product, owns its design values without reading a web file. Scope M5 (renaming the web to `apps/server`) moves one output path rather than the source.
- One fewer generated file, and the CSS parser in `scripts/tokens.ts` goes with it. Mobile gets typed keys straight from source.
- Contrast is checked where the values live, once, instead of in two app suites.
- `globals.css` shrinks to web behaviour, and dead tokens and utilities from before spec 0038 are gone.

**Negative / tradeoffs**:
- Tailwind no longer sees the hand written values in the file it compiles. It reads a generated import, so the token's reasoning comment lives in core, one step away from the CSS.
- The web still has a generated file to keep fresh, and a stale one fails CI until someone runs `pnpm tokens`.
- Pruning in the same change makes the diff larger and AC-5 harder to eyeball. The equivalence script and screenshots carry that load.
- Bringing back a pruned token (a landing glow, a sheet plate) means writing it again in core.

**Neutral**:
- Spec 0034's "globals.css stays the single source" rule and spec 0004's "globals.css is the only file allowed a colour" are replaced by this spec. Their text stays as history.
- No migration, no API change and no store build requirement. The mobile change ships with the next build or OTA update like any other code change.

## Follow-up

- [ ] `/sync` after merge: root `AGENTS.md` (Commands and repo facts, the colour rule and `pnpm tokens`), `packages/core/AGENTS.md` (Generated files), `apps/web/components/AGENTS.md` (Tokens and utilities, the five plates list), `apps/mobile/AGENTS.md` (Styling) and `apps/web/lib/seo/AGENTS.md` (the card's colour source).
- [ ] Scope M5: when `apps/web` becomes `apps/server`, update the one output path in `packages/core/scripts/tokens.ts`.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).
