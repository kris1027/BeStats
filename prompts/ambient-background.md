# Ambient app background (Media Detail 1b)

## Goal

Give the whole app the background of the Claude Design file `Media Detail 1b.dc.html` (project "Multi-media app redesign", its `ambient()` layer), replacing today's plain black (prompts/black-page-background.md). Only the background: no other part of that design changes in this work. Same branch and PR (`feat/media-detail-redesign`, PR #144).

## Inspected code

- Design: `Media Detail 1b.dc.html`, function `ambient(m, src, scrolled)` and its CSS (`amb-drift-a`, `amb-drift-b`, `amb-breathe`, the reduced motion rule). Read through the claude_design MCP. The other selected files (`support.js` is the canvas runtime; `img/s-se2.png`, `img/w-shot1.png`, `img/w-shot2.png` are sample artwork) hold nothing the background needs.
- `apps/mobile/src/ui/theme/stack-options.tsx` (`PAGE_BACKGROUND`, `HEADER_BACKGROUND`, `STACK_SCREEN_OPTIONS.contentStyle`), `apps/mobile/src/app/_layout.tsx`, `apps/mobile/src/app/(tabs)/(index,search,library,account)/_layout.tsx`.
- `apps/mobile/src/features/titles/title-header.tsx` (`TitleScroll`: the scroll view must stay the screen's first view), `title-backdrop.tsx` (hero fade to `color-background`), `title-header-fade.tsx`, `section-nav.tsx`, `ui/pinned-bar.tsx`, `features/cards/card-link.tsx` (readers of `HEADER_BACKGROUND`).
- `features/titles/native/episode-list.tsx` (SwiftUI list with `scrollContentBackground("hidden")`).
- History: the removed warm background (`git show fa5bdf86^:apps/mobile/src/ui/page-background.tsx`, `.../assets/images/grain.png`, `.../scripts/grain.mts`) and the `screenLayout` stack wrapper removed in `c0192509`.
- `packages/core/src/tokens.ts`, `tokens-contrast.test.ts`, `design-tokens-boundary.test.ts`.

## Skills used

`expo-animation` (UI thread motion, Reduce Motion), `expo-router` (stack `screenLayout`), `expo-design-system` (tokens).

## The design's layers (for reference)

1. Base `#0b0b0e`.
2. Artwork wash: the title's backdrop, `inset -20%`, blurred 60px, saturate 1.5, opacity breathing 0.32 to 0.46 over 14s; the whole wash drops to 0.5 once scrolled past the hero (0.6s ease).
3. Two glows, 120% by 60% ellipses blurred 70px: an accent at 0.38 (top left, drifting over 26s) and a tint at 0.45 (right, from 45% down, drifting over 32s).
4. Vignette: `radial-gradient(120% 80% at 50% 0%, transparent 30%, base 70% at 75%, base 100%)`.
5. Grain: fractal noise at 6%, overlay blend.
6. `prefers-reduced-motion`: every animation off.

## Decisions (owner's answers, 2026-12-13)

1. **Every screen** gets base, vignette and grain.
2. **Title pages** (movie, show, game, in every state once artwork is known) add the artwork wash, and no glows: the blurred artwork already carries the title's colours, so no colour extraction library and no native rebuild.
3. **Every other screen** (Home, Search, Library, Account, season, lists, sign in, About) adds two neutral glows in fixed colours instead of the wash.
4. **Motion**: the wash breathes, the glows drift, on the UI thread (Reanimated); all of it stops under Reduce Motion.

## Further decisions and assumptions

5. Tokens in core (the only place a colour may live): `color-ambient-base` `#0b0b0e`; `color-ambient-glow-a` `oklch(0.55 0.06 255)` (cool slate) at `ambient-glow-a-alpha` 38%; `color-ambient-glow-b` `oklch(0.5 0.05 300)` (muted violet) at `ambient-glow-b-alpha` 45%; `ambient-wash-low-alpha` 32%, `ambient-wash-high-alpha` 46%, `ambient-grain-alpha` 6%. The glow hues stay clear of the three meaning colours (rating scale, cyan, Planned teal). The values are a starting point to tune on the simulator.
6. `PAGE_BACKGROUND` and `HEADER_BACKGROUND` become `color-ambient-base`. `color-background` (`#000000`) stays for the splash and anything else that reads it.
7. The background is drawn by a stack `screenLayout` (as the warm background was), not inside a screen, so a title page's scroll view stays the screen's first view and Account's large title keeps working. `contentStyle` and the tab stack's theme background go transparent so it shows.
8. The wash needs a title's artwork, which only the title screen knows. `screenLayout` provides an `AmbientContext`; `TitleScroll` publishes its backdrop URL and `scrollY` into it, and the layout draws the wash behind the screen. A screen that publishes nothing shows the glows.
9. Blur is `expo-image`'s `blurRadius` on a small image (the `w300` backdrop, cheap to blur), scaled to cover with the design's -20% inset. React Native has no `saturate` filter, so the wash is not oversaturated; noted as a deviation.
10. Glows and vignette are `react-native-svg` radial gradients (the old background's approach; React Native's own `filter: blur()` is Android only). Each glow drifts with a Reanimated transform between the design's two keyframes.
11. Grain comes back as the deleted `grain.png` tile and `scripts/grain.mts` (from git), tiled with `expo-image`, at 6% with `mixBlendMode: "overlay"`.
12. The hero fade (`title-backdrop.tsx`) and its tail fade into `color-ambient-base` instead of black, so the artwork dissolves into the wash. `hero-fade-alpha` keeps its contrast test, now measured over the new base.
13. Headers, the pinned switch fade, the section bar and the link preview keep `HEADER_BACKGROUND` (now the base). If a visible band shows where a glow lights the top, the fades are retuned on the simulator.
14. Android draws the same layers (expo-image blur, SVG and Reanimated work there); checked on the emulator.
15. Small conventional commits on the open PR; no version bump unless asked before merge.

## Expected files

- New: `apps/mobile/src/ui/ambient-background.tsx` (`AmbientBackground`, `AmbientContext`, `useAmbient`), `ambient-background.test.tsx`; `apps/mobile/assets/images/grain.png` and `apps/mobile/scripts/grain.mts` restored, with the `grain` script in `apps/mobile/package.json`.
- Edit: `packages/core/src/tokens.ts` (+ `tokens-contrast.test.ts` for the new base), `apps/server/app/tokens.generated.css` (`pnpm tokens`), `apps/mobile/src/ui/theme/stack-options.tsx` (+ test), `apps/mobile/src/app/_layout.tsx`, `apps/mobile/src/app/(tabs)/(index,search,library,account)/_layout.tsx`, `apps/mobile/src/features/titles/title-header.tsx`, `title-backdrop.tsx`.
- Docs: `apps/mobile/AGENTS.md` (Styling, Commands), `features/titles/AGENTS.md`, `packages/core/AGENTS.md` (tokens).

## Requirements

- R1: every screen, in every state, shows the base, vignette and grain; no screen is plain black.
- R2: a movie, show or game page shows its own artwork blurred behind the page, dimming to half once scrolled past the hero; no glows there.
- R3: every other screen shows the two neutral glows.
- R4: the wash breathes and the glows drift; with Reduce Motion on, nothing moves.
- R5: the background takes no touches and is hidden from screen readers.
- R6: no colour literal outside core's tokens; text keeps 4.5:1 over the base.

## Security considerations

None: a visual change with no data, auth or network effect beyond loading the title's already public backdrop image once more at a small size.

## Acceptance criteria

- AC-1: Home, Search, Library and Account show a near-black page with two soft glows, a vignette and grain.
- AC-2: Inception, Breaking Bad and The Witcher 3 each show their own colours washed behind the page; scrolling past the hero dims the wash.
- AC-3: with Reduce Motion on, the wash and glows are still.
- AC-4: the hero, pull to stretch, header fade, pinned section bar, Account's large title and the iOS season list still work, with no seam at the header.
- AC-5: `pnpm typecheck`, `pnpm lint` and `pnpm test` pass, including the token boundary and contrast tests.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` from the repo root (`pnpm tokens` first). No `pnpm build` or `test:db`: no server route or database change.

## Manual test steps

1. `pnpm dev:docker`, then in `apps/mobile` `npx expo start --dev-client`; open the iOS Simulator.
2. Home, Search, Library, Account: near-black page, two slow glows, vignette, faint grain; the pinned switch and Account's large title meet the page with no band.
3. Open `bestats://movies/27205`, `bestats://shows/1396` and `bestats://games/1942`: each page is tinted by its own artwork; scroll past the hero and the tint dims; the section bar pins cleanly.
4. Open a show's season: glows behind the SwiftUI list.
5. Settings › Accessibility › Motion › Reduce Motion on: reopen steps 2 and 3, nothing moves.
6. Repeat steps 2 and 3 on the Android emulator.

## Amendment (as built)

- Decision 5: the wash breathes between `ambient-wash-low-alpha` 14% and `ambient-wash-high-alpha` 20%, not the design's 32 to 46%: `tokens-contrast.test.ts` measures muted text over white at the wash's strength, and 46% gave 1.7:1; 20% keeps 4.66:1. Each glow is tested alone (their centres sit half a screen apart), both pass.
- Decisions 7 and 8: no `AmbientContext`. The bare tab roots (Home, Search, Library, Account) share one `AmbientBackground` drawn behind their tab stack, whose theme background goes transparent, so a large title still finds its scroll view first. Every pushed screen gets its own through the stack's `screenLayout` (`ui/theme/stack-options.tsx`), so a pushed screen stays opaque over the one under it. A title page skips `screenLayout` (`tabScreenLayout`) and draws its own inside the scroll view (`StillAmbient` in `title-backdrop.tsx`, held still against the scroll), since only it knows the artwork; its loading, error and invalid states wrap themselves in `screenLayout`.
- Decisions 12 and 13: the hero fade ends in the solid base, and its tail runs on 200pt to clear, so neither the sharp artwork nor the dimmer wash shows a line. The section bar is clear while it sits in the page and takes `HEADER_BACKGROUND` once it pins, since content scrolling under a translucent bar showed through its labels.

