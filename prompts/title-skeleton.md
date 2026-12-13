# Title page skeleton in the Immersive shape

## Goal

The movie, show and game pages load behind a skeleton in the shape of the Immersive page (prompts/media-detail-redesign.md, decision 15), so nothing jumps when the detail arrives. Today `TitleSkeleton` (`ui/skeleton.tsx`) still draws the old header: a 16:9 backdrop, a poster beside two lines, two pills and two 110/140pt buttons. The loaded page is a 1.1 × width hero with the title over its fade, the stat strip, full width buttons, the section bar and Overview. The tracking gate's own loading row (two 140pt pills) also no longer matches the full width buttons.

Done when the skeleton lines up with the loaded page at its hero, strip and buttons, the checks pass, and the simulator walk holds.

## Inspected code

- `ui/skeleton.tsx` (`Skeleton`, `TitleSkeleton`), `ui/centered-state.tsx` (`LoadingState`, `SKELETONS`), `ui/skeleton.test.tsx`.
- `features/titles/title-states.tsx` (`TitleRead`: loading under the solid stack header, inside `screenLayout`), `title-header.tsx` (`TitleScroll`, `backdropHeight`), `title-backdrop.tsx` (`HERO_FADE`, `HERO_TEXT_FROM`), `title-hero.tsx`, `stat-strip.tsx` (`StatStrip`, cell classes, `PersonalCell` loading view), `status-control.tsx` (`TrackingBlock`), `tracking-gate.tsx` and its test, `movie-tracking.tsx`, `section-nav.tsx` (`SectionBar`: h-12 text tabs, gap-6, px-4, hairline), `movie-screen.tsx`, `show-screen.tsx`, `game-screen.tsx`.
- `lib/images.ts` (`heroArtworkHeight` = width × 1.1, while the old skeleton uses `artworkHeight`, 16:9).

## Skills used

None beyond the repo's AGENTS.md files; no new library API.

## Decisions and assumptions

1. **Where it lives**: `TitleSkeleton` moves to `features/titles/title-skeleton.tsx` (the file decision 15 named), since it reuses the titles feature's parts (`HERO_FADE`, `StatStrip`, `backdropHeight`), which `ui/` must not import. `LoadingState` loses its `title` layout and gains an optional `children` that replaces the layout's skeleton, so the label and the one progressbar stay in one place.
2. **Hero**: the loading screen keeps the solid stack header (no `TitleScroll` yet), so the artwork block is `heroArtworkHeight(width)` under it, and its bottom edge lands exactly where the loaded artwork's does (artwork plus header, from the top). It is a square cornered skeleton with `HERO_FADE` over it, so it fades into the page as the artwork does. The title (34pt line, 70%), meta (15pt line, 45%) and three chip pills (28pt) sit in the same text area as `TitleHero` (`(1 - HERO_TEXT_FROM)` of the backdrop height, `px-5 pb-4 gap-2.5`).
3. **Stat strip**: the real `StatStrip` with three cells, each a 50pt ring and a label line, in the cells' own padding, so the strip is the loaded strip's height.
4. **Buttons**: one row of 44pt pills that fill it: two on a movie, one on a show, three on a game (`TitleRead` takes a `controls` count from each screen). Signed out shows the same row; the gate's Sign in button is one 44pt control and the strip is unchanged, so the height still matches.
5. **Section bar and Overview**: a 48pt bar of four short tab lines over the hairline, then four Overview lines, so the first screen is filled the way the page fills it. Nothing below the fold.
6. **Tracking gate**: its loading pills become `flex: 1`, so they read as the full width buttons they stand for (the season screen's gate too, where the controls also span the row).
7. Pulse, Reduce Motion and screen reader hiding stay `Skeleton`'s, unchanged.
8. **Inset placeholders** (found in the simulator): a skeleton inside the strip's grouped panel vanished, since both are `color-grouped`. `Skeleton` gains `inset`, filled with the score ring's own track colour (`color-foreground` at 14%), used by the strip's ring and label placeholders here and by `PersonalCell`'s loading view, which had the same blank look.

## Expected files

- New: `apps/mobile/src/features/titles/title-skeleton.tsx`, `title-skeleton.test.tsx`.
- Changed: `ui/skeleton.tsx` (drop `TitleSkeleton`, add an `artwork` shape with no radius), `ui/centered-state.tsx` (`children`), `ui/skeleton.test.tsx` (the title test moves), `features/titles/title-states.tsx` (`controls`), `movie-screen.tsx`, `show-screen.tsx`, `game-screen.tsx` (pass `controls`), `tracking-gate.tsx`, `title-header.tsx` (comment), `features/titles/AGENTS.md` (one line).

## Requirements

- R1: The skeleton's hero bottom, strip and button row sit where the loaded page draws them on a 390pt phone.
- R2: One progressbar with the screen's label; every skeleton hidden from screen readers; no pulse under Reduce Motion.
- R3: No colour literal, no `useMemo`/`useCallback`/`memo`, `ui/` imports nothing from `features/`.

## Security considerations

None: no data, route or write changes.

## Acceptance criteria

- AC-1: Opening a movie, show or game shows the new skeleton, and when the detail arrives the title, strip and buttons appear in place without a jump.
- AC-2: The tracking gate's loading row fills the width.
- AC-3: Tests: the title skeleton announces once, hides its skeletons, uses the hero height, and draws 1, 2 or 3 button pills.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`.

## Manual test steps

1. `pnpm dev:docker`; in `apps/mobile` `npx expo start --dev-client`; iOS simulator.
2. With the network throttled (or a cold cache), open `bestats://movies/27205`: the skeleton shows the faded hero block with title, meta and chip lines low in it, the three cell strip, two full width pills, the tab bar lines and Overview lines; when Inception loads, the title, strip and buttons land where their skeletons were.
3. Repeat for `bestats://shows/456` (one pill) and `bestats://games/1942` (three pills).
4. Signed in, on a loaded movie with a slow state read, the button pills fill the row.
5. Reduce Motion on: the skeleton does not pulse.
