# features/search

Search: the Search tab (`search-screen.tsx`), the filters sheet (`filters-sheet.tsx` with `native/filters-sheet`, `native/filters-model.ts`, `native/filters-platform-rows.ts`) and `search-results.ts`. Read `apps/mobile/AGENTS.md` first; its app wide rules apply here. Paths are under `apps/mobile/src/`.

## Rules

- `search-results.ts`: `searchView`, the pure mapping from loaded search pages to what the screen shows.
- Search's title field is the native search bar (`Stack.SearchBar` in `search-screen.tsx`; the Search tab has `role="search"` and sits last, so on iOS 26 and later it becomes the Liquid Glass search field in the tab bar), with Filters as a text `Stack.Toolbar` button in Search's native header (its badge and spoken name did not follow a change on iOS 27, so the count is in the words) and the media switch pinned under that header; the bar keeps the navigation bar while searching (`hideNavigationBar={false}`) and cuts text past `MAX_QUERY_LENGTH` through its ref's `setText`; a games search's Platforms filter reads `/api/v1/platforms` (`fetchPlatforms` in `features/catalog/catalog.ts`) and opens the platforms view inside the filters sheet.
- Search adjusts its params to a new media type during render, never in an effect, which would commit a frame of the old type's results under the new tab (`features/catalog/catalog-screens.test.tsx` counts those frames).
- The filters sheet splits rules from drawing: `features/search/filters-sheet.tsx` builds a `FiltersModel` (`features/search/native/filters-model.ts`: choices, caps, Clear filters, the platforms view) and `features/search/native/filters-sheet.tsx` lays it out, a SwiftUI `Form` in the system sheet on iOS (genre and platform `Toggle`s, menu `Picker`s for Year and Rating, tinted `color-primary`) and Material filter chips and checkboxes on Android; a SwiftUI toggle flips only from its switch, not its label.
