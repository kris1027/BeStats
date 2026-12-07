# M7: FlashList for lists and grids

## Goal

Swap every React Native `FlatList` in the app for FlashList v2 (`@shopify/flash-list`, the version Expo SDK 58 bundles: 2.3.2), starting with the infinite library and catalog grids. Nothing a user sees should change: the same three column grids, rows, spacing, infinite scroll, pull to refresh, loading, empty and error states. Long lists should scroll smoother because FlashList recycles cells instead of mounting new ones.

Scope row M7 in `docs/scope/scope.md`. It names the library and says behaviour stays the same, so no spec is owed (the `/develop` spec gate passed with no open decision).

## Inspected

Seven `FlatList`s, all in `apps/mobile/src/features/`:

| File | What it is | FlatList props that need care in v2 |
|---|---|---|
| `cards/poster-grid.tsx` | Catalog list pages and Search results, 3 columns, infinite | `columnWrapperStyle` (not supported in v2), `contentContainerStyle.gap` (v2 takes padding only), `className` |
| `library/library-screen.tsx` | Library pages, 3 columns, infinite, pull to refresh, empty state | same as above, plus `RefreshControl`, `ListEmptyComponent` |
| `catalog/landing-section.tsx` | Home rows, horizontal | `contentContainerClassName="gap-3 px-4"` |
| `titles/title-extras.tsx` | More like this, horizontal | same |
| `titles/cast-row.tsx` | Cast, horizontal | same |
| `titles/screenshot-row.tsx` | Game screenshots, horizontal | same |
| `titles/screenshots-screen.tsx` | Full screen pager | `getItemLayout` (gone in v2), `pagingEnabled`, `initialScrollIndex` |

Also read: `ui/grid-layout.ts` (`GRID`, `gridCardWidth`), `cards/card-link.tsx` (the only card with local state: `menuOpen` for the Android menu), the feature `AGENTS.md` files for cards, catalog, library and titles, `apps/mobile/AGENTS.md` (Jest and NativeWind notes), and the FlashList 2.3 docs (usage, v2 changes, migration).

## Skills used

`develop`, `react-native-best-practices` and `vercel-react-native-skills` (list performance, recycling), `react-native-testing` (the list screens keep their RNTL tests).

## Decisions and assumptions

1. **Version.** Install with `npx expo install @shopify/flash-list`, so it lands on 2.3.2, the one SDK 58 lists. v2 needs the New Architecture, which the app already runs.
2. **Grid spacing without `columnWrapperStyle` or `gap`.** v2 drops both. I keep the exact layout this way: the list's horizontal padding becomes `gutter - gap / 2` (10), every cell centres its card and adds `gap / 2` (6) on each side, so the outer edge stays 16 and the gap between cards stays 12. The 20 between rows becomes each cell's bottom padding, and the header and footer get the same spacing, so rows, header, footer and the bottom edge sit where they sit today. The numbers come from `GRID` (a new `rowGap: 20` joins it), so `PosterGrid`, the library grid and `PosterGridSkeleton` keep one shape.
3. **Horizontal rows.** `contentContainerClassName="gap-3 px-4"` becomes `contentContainerStyle={{ paddingHorizontal: 16 }}` plus a 12 wide `ItemSeparatorComponent`. NativeWind only maps class names onto React Native's own components, so a FlashList takes plain styles.
4. **Pager.** `getItemLayout` goes (v2 measures cells itself). `pagingEnabled`, `initialScrollIndex` and the page counter in the title stay as they are.
5. **Recycled state.** FlashList reuses a cell for another title, so a `useState` inside a card could leak. Only `CardLink`'s `menuOpen` is local state; it switches to FlashList's `useRecyclingState`, which resets when the card's link changes and behaves like `useState` outside a list.
6. **Defaults kept.** No `estimatedItemSize` (v2 ignores it). v2's `maintainVisibleContentPosition` stays on (its default), so appending a page never jumps the scroll.
7. **Branch.** `feat/mobile-flashlist` off `main`, small conventional commits: dependency, grids, rows and pager, docs. I won't push or open a PR until you ask.

## Expected files

- `apps/mobile/package.json`, `pnpm-lock.yaml`: `@shopify/flash-list`.
- `apps/mobile/src/ui/grid-layout.ts`: `rowGap`, the cell and content padding helpers.
- The seven files in the table above, plus `cards/card-link.tsx`.
- Tests that need a FlashList in Jest, if any (`jest.setup.ts` gets a stand in only if FlashList renders nothing under Jest).
- A new guard test that fails on any `FlatList` import in `apps/mobile/src` (the scope's "no FlatList left").
- `apps/mobile/AGENTS.md` and `features/cards/AGENTS.md`: one line each on FlashList and recycled state.
- `docs/scope/scope.md`: M7 status and the Build it box.

## Requirements

From scope M7: no `FlatList` left in the app; infinite scroll, pull to refresh and empty states behave as before; scrolling a long library stays smooth on a device.

## Security considerations

None. No request, query key, token or cache rule changes. Only how rows render.

## Acceptance criteria

- AC-1: `grep -r FlatList apps/mobile/src` finds nothing outside the guard test, and the guard test passes.
- AC-2: Catalog list pages and Search load the next page at the end of the list, show the spinner and the Retry footer as before.
- AC-3: Library loads more pages, pulls to refresh (spinner under the pinned switch), shows its loading, empty and error panels as before.
- AC-4: Grids and rows keep today's spacing (16 edge, 12 between cards, 20 between rows).
- AC-5: The screenshot pager opens on the tapped screenshot and its title counts pages as you swipe.
- AC-6: An Android card menu never reopens on a different card after scrolling.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` from the repo root (mobile Jest count before and after reported). No server code changes, so no `pnpm build`.

## Manual test steps

You can run these on the iOS simulator (and an Android emulator if you have one up):

1. `pnpm dev`, open the app. Home: each row scrolls sideways with the same spacing as before.
2. Open a list (Popular shows). Scroll to the end several times: more pages load, the spinner shows, the grid stays three columns with even gaps.
3. Search for "star". Scroll: more results load. Open a title, go back: your place is kept.
4. Library, signed in: scroll a long page, pull to refresh, switch to an empty page (empty panel shows), turn off the network and pull (error state).
5. A game with screenshots: tap the third one, the pager opens on 3 of N, swipe, the counter follows.
6. A movie page: Cast and More like this rows scroll sideways.
7. On a real device, fling through a long library page: no blank cells and no stutter.

## Build deviations

- `npx expo install` chose `~2.3.3`, a patch above the 2.3.2 the plan named; same 2.3 line.
- The FlatList guard is a test in `src/ui/theme/ui-boundary.test.ts`, not a new file at the top of `src/`, since `layer-boundary.test.ts` allows no new file there.
- Jest uses a FlashList measuring stand in in `jest.setup.ts` (plain functions) instead of the library's `jestSetup`, which `jest.resetAllMocks()` wiped. `transformIgnorePatterns` gains `@shopify/flash-list`.
- Grid cells shift their card with `paddingLeft` (`gridCellStyle`) instead of the list padding in decision 2, so the header, empty state and footer keep the full width as before. The card is placed, not centred, and lands on the same 16 / 12 / 20 spacing AC-4 asks for (`grid-layout.test.ts` checks it at six widths).
- After review: the row gap and the 24 end padding joined `GRID` (`rowGap`, `endPadding`) as decision 2 asked, and `PosterGridSkeleton` reads `GRID.rowGap`. Both grids draw through one `GridList` (`ui/grid-list.tsx`) and the four card rows through one `HorizontalRow` (`ui/horizontal-row.tsx`, replacing `row-gap.tsx`), so neither repeats the spacing. These two files are beyond the expected files above.
- The guard test also bans `SectionList` and `VirtualizedList`, the other two React Native lists that FlashList replaces.
- `CardLink` keys its recycled menu on `hrefKey(href)`, which sorts a link object's params, instead of `JSON.stringify`.
