# M9: Large screens split into sections

## Goal

Break the largest screen files of the Expo app into focused section files, so each part is easy to read and change. Nothing moves on screen and nothing behaves differently: the same components, props, hooks, queries, writes, toasts and accessibility labels, only in more files.

Scope row M9 in `docs/scope/scope.md`. It is a pure refactor (files split, imports change), so no spec is owed (the `/develop` spec gate passed with no open decision).

## Inspected

Line counts (`wc -l`, tests excluded), every app file over 300:

| File | Lines | Kind |
|---|---|---|
| `features/titles/season-screen.tsx` | 754 | screen |
| `ui/launch-overlay.tsx` | 421 | animation component |
| `features/cards/poster-card.tsx` | 412 | card component |
| `features/cards/library-actions.ts` | 386 | write hooks |
| `features/library/library-screen.tsx` | 368 | screen |
| `features/titles/show-screen.tsx` | 366 | screen |
| `features/titles/title-header.tsx` | 340 | screen scaffold (`TitleScroll`) |
| `ui/native/native-form.tsx` | 321 | native form |
| `features/titles/title-extras.tsx` | 321 | title sections |
| `features/titles/native/episode-list.tsx` | 308 | native list |

Read in full: the four files the scope names (season, library, show, title header), `apps/mobile/AGENTS.md`, `features/titles/AGENTS.md`, `features/library/AGENTS.md`, `layer-boundary.test.ts` and the tests that import these files (`season-android.test.tsx`, `show-tracking.test.tsx`, `library-screen.test.tsx`, `title-header.test.tsx`, `title-screens.test.tsx`).

## Skills used

`develop`, `vercel-react-native-skills` and `react-native-best-practices` (component boundaries, no new re-renders), `react-native-testing` (the screen tests keep passing unchanged).

## Decisions and assumptions

1. **Which files.** The four the scope names: season, library, show and the title header. The scope's done line says "no screen file", so the other six files over 300 (launch overlay, poster card, library actions, native form, title extras, episode list) stay as they are; each is one component or one hook family, not a screen of sections. Say No if you want them in this pass too.
2. **Plain moves, no rewrites.** Each section keeps its code, its JSDoc and its comments word for word; only the `function` becomes `export function`, and each newly exported function keeps (or gains) a JSDoc block citing its `AGENTS.md` section, as the code conventions ask. No prop, hook order, class name or label changes.
3. **Season screen (754) into five files**, all in `features/titles/`:
   - `season-screen.tsx`: `SeasonScreen` and `SeasonBody` (about 190 lines).
   - `season-tracking.tsx`: `useSeasonTracking`, its intent types and `undoIntent` (about 230).
   - `season-controls.tsx`: `SeasonControls`, the Mark season watched button, the watched count and the season rating line, today drawn inline at the end of `useSeasonTracking` (about 80). The hook still returns `controls` as an element, so `SeasonBody` does not change.
   - `season-episode.tsx`: Android's `TrackedEpisode`, the iOS list's `listRow`, `upcomingNoteFor` and `upcomingNote` (about 160).
   - `season-header.tsx`: `SeasonHeader` (about 50).
4. **Library screen (368) into three files**, in `features/library/`:
   - `library-screen.tsx`: `LibraryScreen` and `resolveLibraryParams` (its test imports it from here), about 220.
   - `library-header.tsx`: `PageSegments` and the header notes (capped, failed with Retry) as `LibraryHeader` (about 90).
   - `library-states.tsx`: `LibrarySkeleton`, `ScrollState` and the next page footer as `LibraryFooter` (about 90).
5. **Show screen (366) into three files**, in `features/titles/`:
   - `show-screen.tsx`: `ShowScreen` (about 160).
   - `show-tracking.tsx`: `ShowTracking` and `Progress` (about 95), next to the existing `show-tracking.test.tsx`.
   - `show-seasons.tsx`: `Seasons` and `SeasonPoster` (about 120).
6. **Title header (340) into three files**, in `features/titles/`:
   - `title-header.tsx`: `TitleScroll`, `backdropHeight`, `OverBackdrop`, `POSTER_OVERLAP`, `HeaderOptions` (about 180). Every importer keeps importing from here.
   - `title-header-fade.tsx`: `solidness`, `HeaderSolid`, `HeaderFade`, `HeaderTitle` and `FADE_DISTANCE` (about 85).
   - `title-backdrop.tsx`: `Backdrop`, `stretchTransform` and `StillBackground` (about 90).
   `title-header.test.tsx` imports `solidness` and `stretchTransform` from their new files (no re-export, since the app has no barrels).
7. **A guard so it stays true.** `layer-boundary.test.ts` gains one case: every `*-screen.tsx` under `src/features/` is at most 300 lines. Today's largest after the split would be `search-screen.tsx` (287).
8. **Docs.** `features/titles/AGENTS.md` names `useSeasonTracking` in `season-screen.tsx` and `TitleScroll`'s parts; those lines get the new file names. `features/library/AGENTS.md` gets the two new files. `apps/mobile/AGENTS.md` gets one line on the 300 line screen rule.
9. **Branch.** `feat/mobile-screen-sections` off `main`, one small conventional commit per screen (`refactor(mobile): ...`), then the guard test and docs. I won't push or open a PR until you ask.

## Expected files

- New: `features/titles/{season-tracking,season-controls,season-episode,season-header,show-tracking,show-seasons,title-header-fade,title-backdrop}.tsx`, `features/library/{library-header,library-states}.tsx`.
- Changed: `features/titles/{season-screen,show-screen,title-header}.tsx`, `features/library/library-screen.tsx`, `features/titles/title-header.test.tsx` (imports), `layer-boundary.test.ts`.
- Docs: `features/titles/AGENTS.md`, `features/library/AGENTS.md`, `apps/mobile/AGENTS.md`, `docs/scope/scope.md` (M9 status, Build it box, code pointer).

## Requirements

From scope M9: no screen file over about 300 lines; behavior and look unchanged; tests still pass.

## Security considerations

None. No request, query key, cache rule, token or write changes; only where code lives.

## Acceptance criteria

- AC-1: no `*-screen.tsx` under `apps/mobile/src/features/` is over 300 lines, and the new guard case passes.
- AC-2: `title-header.tsx` is under 300 lines and every importer still imports `TitleScroll`, `backdropHeight`, `OverBackdrop` and `POSTER_OVERLAP` from it.
- AC-3: the Jest suite passes with the same number of tests as before, plus the one guard case, and no screen test changes except the `title-header.test.tsx` imports.
- AC-4: the season, show, library, movie and game pages look and behave as before on iOS (and Android, if an emulator is up).

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` from the repo root (mobile Jest count before and after reported). No server code changes, so no `pnpm build`.

## Manual test steps

You can run these on the iOS simulator (and an Android emulator if you have one up), with `pnpm dev:docker` and `pnpm dev`:

1. Open a show (for example Severance). The backdrop runs under the clear header, the header turns solid as you scroll, pulling down stretches the artwork.
2. Signed in, press Plan to watch, then Tracking: the progress line and the Undo toast show as before. The Seasons list shows each season's rating and poster (or its "S01" plate).
3. Open a season. Mark season watched, then Undo. Mark one episode, then Undo. Rate an episode in the score sheet, then Clear rating from the long press menu. Previous and Next season still navigate.
4. Signed out, open the same season: no controls, Sign in to track shows.
5. Library: switch Shows, Movies, Games and the page segments, scroll to load more, pull to refresh, open an empty page, turn the network off and pull (error state with Retry).
6. A movie and a game page: the header behaves as in step 1.
