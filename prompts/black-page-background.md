# Black page background in the app

> **Superseded 2026-12-13 by [ambient-background.md](ambient-background.md)**, on the same branch: the plain black page gave way to the design's ambient background, which brings the grain tile, `screenLayout` and a title page layer (`StillAmbient`) back. This plan's requirement that none of them remain no longer holds; its decisions 1 and 5 (mobile only, plates unchanged) still do.

## Goal

Replace the app's warm page background (gradient, three blobs, pinstripe, wash, vignette and grain) with plain black, and delete every file that only served it. The three web pages keep their background. Same branch and PR as the Immersive title pages (`feat/media-detail-redesign`, PR #144).

## Inspected code

- `apps/mobile/src/ui/page-background.tsx` and `page-background.test.tsx`: `PageBackground`, `GRAIN_TILE`, `grainTiles`.
- `apps/mobile/assets/images/grain.png`, `apps/mobile/scripts/grain.mts`, the `grain` script in `apps/mobile/package.json`.
- `apps/mobile/src/ui/theme/stack-options.tsx`: `HEADER_BACKGROUND` (the page's top colour under the wash), `STACK_SCREEN_OPTIONS` (`contentStyle` transparent), `screenLayout`, `tabScreenLayout`, `isTitlePage`; `stack-options.test.tsx`.
- `apps/mobile/src/app/_layout.tsx` (root stack, `screenLayout`) and `apps/mobile/src/app/(tabs)/(index,search,library,account)/_layout.tsx` (draws `PageBackground` behind the tab stacks, theme background transparent, `tabScreenLayout`).
- `apps/mobile/src/features/titles/title-backdrop.tsx` (`StillBackground`), `title-header.tsx` (`TitleScroll` draws it), `title-states.tsx` (`TitleRead` wraps its states in `screenLayout`).
- `HEADER_BACKGROUND` readers: `ui/pinned-bar.tsx`, `features/cards/card-link.tsx` (link preview), `features/titles/title-header-fade.tsx`, `features/titles/section-nav.tsx`.
- `packages/core/src/tokens.ts`: `color-background` is `#000000`; the `color-page-*` and `page-*-alpha` tokens are also read by the server's `components/layout/page-background.tsx` and its contrast tests.
- Docs: `apps/mobile/AGENTS.md` (Commands, Styling), `features/account/AGENTS.md`, `features/cards/AGENTS.md`, `features/titles/AGENTS.md`.

## Skills used

`grilling` (the decisions below), `expo-router` for the stack options.

## Decisions and assumptions

1. Mobile only. The web pages, `apps/server/components/layout/page-background.tsx` and the `color-page-*` / `page-*-alpha` tokens stay, since the server still draws them (root AGENTS.md section 3).
2. The black is the existing `color-background` token (`#000000`), the colour the splash and the hero fade already use. No new token.
3. `HEADER_BACKGROUND` becomes `tokenColor("color-background")`, so the native header, the pinned switch's fade, the title header fade, the section bar and the link preview all meet the page without a seam. The export stays, so its readers do not change.
4. Black is painted by the stacks, not by a view: `STACK_SCREEN_OPTIONS.contentStyle` takes `color-background`, and the tab stack's theme background becomes `color-background` instead of transparent. A background colour adds no view before the scroll view, so Account's large title and the title pages' top edge rules still hold. `screenLayout`, `tabScreenLayout`, `isTitlePage`, `StillBackground` and the tab stack's background layer go; `TitleRead` returns its states unwrapped. If the simulator shows a see through pushed screen or a broken large title, a single plain black `View` takes the old layer's place there.
5. Glass plates, pills, toasts and the hero fade keep their colours; retuning for black is a later change if wanted.
6. Small conventional commits on the open PR; no version bump unless asked before merge.

## Expected files

- Delete: `apps/mobile/src/ui/page-background.tsx`, `apps/mobile/src/ui/page-background.test.tsx`, `apps/mobile/assets/images/grain.png`, `apps/mobile/scripts/grain.mts`.
- Edit: `apps/mobile/package.json` (drop `grain`), `apps/mobile/src/ui/theme/stack-options.tsx`, `apps/mobile/src/ui/theme/stack-options.test.tsx` (replaced by a test of the black options, or removed with `tabScreenLayout`), `apps/mobile/src/app/_layout.tsx`, `apps/mobile/src/app/(tabs)/(index,search,library,account)/_layout.tsx`, `apps/mobile/src/features/titles/title-backdrop.tsx`, `title-header.tsx`, `title-states.tsx`, and any test that mocks `@/ui/page-background`.
- Docs: `apps/mobile/AGENTS.md` (Commands: drop `pnpm grain`; Styling: the background bullet), `features/account/AGENTS.md`, `features/cards/AGENTS.md`, `features/titles/AGENTS.md`.

## Requirements

- Every screen (tab roots, pushed screens, title pages and their loading, error and invalid id states, the auth modals) shows a pure black page.
- Headers, the pinned switch fade, the title header fade, the section bar and the link preview are the same black.
- No reference to `PageBackground`, `grain`, `screenLayout` or `StillBackground` remains in `apps/mobile`.
- No colour literal outside core's tokens (`design-tokens-boundary.test.ts`).

## Security considerations

None: a visual change with no data, auth or network effect.

## Acceptance criteria

- AC-1: every app screen's background is `#000000`, with no gradient, blob, stripe or grain.
- AC-2: header, pinned bar fade and title header fade meet the page with no visible seam.
- AC-3: Account's large title still collapses on scroll (iOS).
- AC-4: title pages keep the full bleed backdrop, pull stretch, hidden top edge effect and pinned section bar; a pushed title page is never see through, in every state.
- AC-5: the files listed under Delete are gone and nothing references them.
- AC-6: the web pages look unchanged.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` from the repo root. No `pnpm build` or `test:db`: no server, route or database change.

## Manual test steps

1. `pnpm dev`, open the iOS Simulator dev client (`npx expo start --dev-client --clear`).
2. Home, Search, Library, Account: the page is black, the pinned switch fades into black with no band.
3. Account: scroll; the large title collapses into the bar.
4. Open a movie, a show and a game: backdrop full bleed under a clear header, pull down stretches it, the header fades to black on scroll, the section bar pins on black.
5. Open a bad id (e.g. a deep link to `/movies/not-an-id`) and a title while offline: the error states sit on black, not see through.
6. Long press a poster: the link preview is black.
7. Open Sign in and About: black.
8. Repeat steps 2 and 4 on the Android emulator.
