# features/catalog

Catalog: Home (`home-screen.tsx`) and the catalog lists (`catalog-list-screen.tsx`), the public catalog reads (`catalog.ts`), the Shows, Movies, Games choice (`media-type.tsx`, `media-switch.tsx`, `media-options.ts`), Home's sections (`landing-section.tsx`, `dated-card.ts`) and paged results (`page-results.ts`). Read `apps/mobile/AGENTS.md` first; its app wide rules apply here. Paths are under `apps/mobile/src/`.

## Rules

- `catalog.ts`: the public catalog calls and `catalogKeys`, all under `CATALOG_QUERY_ROOT` (`"catalog"`, defined in `lib/query-client.ts` beside `PRIVATE_QUERY_ROOT`), never the private root, so sign out keeps them and signed out browsing works. `findEpisode` finds an episode in a season read, so an Up next card's episode name and its Mark watched action always name the same one.
- `media-type.tsx`: the Shows, Movies, Games choice Home and Search share. Home reads the type through `useDeferredValue`.
