# Mobile card parity: rimless posters, one card overlay

## Goal

1. Every poster in the app looks like the title screen's poster: the artwork with rounded corners and no gradient rim.
2. A catalog card (`PosterCard`: Home rows, Search, catalog lists, Similar) shows exactly what the title's library card shows over the poster. It has the same top-left badge and the same bottom pill, drawn by one shared component in the same places. Today a fully watched, rated show reads "Your show rating" in the Library but "TMDB rating + bookmark" on Home.

Mobile only. The web serves no poster cards since spec 0038.

## Inspected

- `apps/mobile/src/components/poster-card.tsx` (`PosterFrame`, `PosterCard`, `CARD_INSET`, the bookmark and Watched marks).
- `apps/mobile/src/components/library-card.tsx` (its private `Badge`, the pill block, `fillsWidth`, the quick-action button).
- `apps/mobile/src/components/glass-pill.tsx` (`GlassPill`, `RatingStar`, `CommunityRatingBadge`, `PersonalScoreBadge`, `CalculatedRatingBadge`).
- `apps/mobile/src/components/detail-header.tsx` (the title screen poster: image + `radius-lg`, no rim; its missing-poster `GlassPlate` keeps the default rim).
- `apps/mobile/src/screens/season-screen.tsx:735` (the season header poster draws `Rim`).
- `apps/mobile/src/components/glass/rim.tsx`, `glass/plate.tsx`, `skeleton.tsx`, `landing-section.tsx`, `poster-grid.tsx`, `title-extras.tsx`.
- `apps/mobile/src/lib/library-card.ts` (`libraryCardView`, `CardBadge`, `CardPill`) and `apps/mobile/src/lib/catalog-card-actions.ts` (`movieCardMarks`, `showCardMarks`, `gameCardMarks`, `CardMarks`).
- `packages/core/src/catalog/library-card.ts` (`LIBRARY_CARD_BADGES`, `libraryCardBadge`), `catalog/movie-page.ts` (`movieCardStatus`), `catalog/game-page.ts` (`gameCardStatus`), `tv/library-page.ts` (`classifyShow`, `ShowPage`).
- `packages/core/src/api/v1/titles.ts` (`v1ShowTitleStateSchema`) and `api/v1/library.ts` (`showPlaceSchema`).
- `apps/web/app/api/v1/me/titles/route.ts`, `apps/web/lib/tracking/commands/read-titles.ts` (it already reads each show's episodes from TMDB), `apps/web/lib/tracking/library-lists.ts` (`getShowLibraryTab`: `getTvShowsSettled` then `classifyShow`).

## Skills used

`develop` flow (root AGENTS.md section 2), `vitest` and `react-native-testing` for the suites, `expo-design-system` for the shared overlay. No schema or RLS work, so no Supabase skills.

## Decisions (agreed in the grilling session, 2026-12-03)

1. **No rim on posters.** `PosterFrame` drops its `Rim` overlay. The season header drops its `Rim`. The missing-poster placeholders (`PosterFrame` and `DetailHeader`) become flat plates with `rim="none"`. Other glass surfaces (pills, buttons, plates) keep their rims.
2. **One overlay component.** A new `CardOverlay` (in `components/card-overlay.tsx`) draws the top-left rating badge and the bottom pill at `CARD_INSET`, with the same sizes, icons, `fitDate` and `fill` rules. It always gives screen readers a label. `PosterCard` and `LibraryCard` both render it. The Library's private `Badge` is deleted.
3. **One view per card.** A pure `cardFace(type, page, data)` in `apps/mobile/src/lib/card-face.ts` returns `{ badge, pill }` from core's `libraryCardBadge` and the pill words (`releasePillText`, `upcomingEpisodePill`, `NEXT_EPISODE_MESSAGES`). `libraryCardView` calls it for the overlay part. `PosterCard` calls it once it knows the title's page. The badge and pill look in `CardMarks` goes away.
4. **Library rule on every catalog card.** A title that is on a library page shows exactly that page's badge and pill, including the TV pill that stretches across the poster. A title on no page shows the plain TMDB/IGDB badge and no pill. This covers titles not in the library, a show you stopped tracking that still has history, and a show whose catalog read failed. It applies to every `PosterCard` use.
5. **Page per type.**
   - Movie: `movieCardStatus(...).page`, as today.
   - Game: from `gameCardStatus`: Want to play unreleased goes to `coming-soon`, Want to play released to `watchlist`, Playing to `upcoming`, Finished to `watched`. This is the same mapping the library tab uses. If that mapping lives only in the web, it moves into core (with `git mv` and its test), so nothing is copied.
   - Show: from the server (decision 6).
6. **The API adds a show's place (additive).** `v1ShowTitleStateSchema` gains `place: showPlaceSchema.nullable()`, reusing the library's place schema (exported from `api/v1/library.ts`). It is set only for a tracked show whose details read succeeded. `readTitles` gets details through the cached `getTvShowsSettled` and runs `classifyShow` with the watched set it already reads. Old app builds ignore the new key, so `MIN_APP_VERSION` stays where it is.
7. **Corner marks.** `PosterCard` drops the bookmark (top right) and the Watched mark (bottom right). It keeps the long-press menu. Superseded by follow-ups F1 and F4: a catalog card now carries its library card's quick action, or an add button.
8. **Lines under the poster stay.** `PosterCard` keeps the title and year. The Library keeps its episode name, episode line and meta.
9. **Loading.** Signed in, a `PosterCard` draws no top-left badge until its state is known, so the TMDB badge never flashes and then swaps. Signed out (or with `known` off), the community badge shows at once, as today.
10. **Screen reader words.** The card's label comes from the same face: the badge label and pill label in place of today's `marks.words`. The "Planned" and "Watched" words go along with their marks.

## Follow-ups (asked during review, 2026-12-03)

- **F1.** Catalog cards carry the Library's real quick action buttons. A tap runs the card menu's entry, with the same Undo.
- **F2.** Show cards on every library page show the show rating; with no rated season, TMDB's rating in amber.
- **F3.** A watched unscored movie shows the TMDB rating.
- **F4.** A released title on no page gets an add button (Plan, Track, Want to play, outline bookmark). It never runs a removal.
- **F5.** Card buttons are 22pt with a 44pt tap area. Every card badge and pill is compact (22pt, 11pt text and icons). Title screens keep 28pt.
- **F6.** A card pill with no button beside it spans the poster with centred text, for every type, on Home and in the Library.
- **F7.** The About legend matches the marks: "TMDB / IGDB rating", "Plan / Track / Want to play", a new "Remove" X, and "Mark watched". The web footer has no legend since spec 0038.

## Expected files

- `packages/core/src/api/v1/titles.ts`, `api/v1/library.ts` (export `showPlaceSchema`), `titles.test.ts`.
- `packages/core/src/catalog/game-page.ts` (or a new core home) for the game-page mapping, plus its test, only if it is not already in core.
- `apps/web/lib/tracking/commands/read-titles.ts` and its test; `apps/web/app/api/v1/upstream-ceilings.json` only if the ceiling test shows the details read is not a cache hit.
- `apps/mobile/src/components/card-overlay.tsx` (new), `poster-card.tsx`, `library-card.tsx`, `glass-pill.tsx` (drop `PersonalScoreBadge` / `CommunityRatingBadge` if nothing else uses them), `detail-header.tsx`, `screens/season-screen.tsx`.
- `apps/mobile/src/lib/card-face.ts` (new) + `card-face.test.ts`, `lib/library-card.ts`, `lib/catalog-card-actions.ts` (menus stay; marks shrink to what the menu and label need).
- Tests: `__tests__/poster-card-actions.test.tsx`, `__tests__/library-screen.test.tsx`, `lib/card-states.test.tsx`, `components/detail-header.test.tsx`, `__tests__/catalog-screens.test.tsx` as they change.
- `apps/mobile/AGENTS.md` / `apps/web/components/AGENTS.md` card notes if they describe the rim or the marks; `docs/scope/scope.md` only if it lists this.

## Requirements

- No poster draws the gradient rim. Posters keep `radius-lg` and the 2:3 shape.
- For every library page and type, a catalog card of a title on that page shows the same badge (tone, star, text) and pill (icon, text, fill) as its `LibraryCard`, from the same `cardFace` call.
- Personal (cyan, score plate) and community (amber) badges stay visibly distinct (AGENTS.md section 9). A show rating keeps one decimal, and no badge ever reads zero.
- The badge and pill keep their 44pt touch rules unchanged (they aren't touch targets). The card stays one link with its long-press menu.
- Loading, empty, error, missing-image and signed-out states still render (AGENTS.md section 3).

## Security considerations

- `/me/titles` stays bearer-authenticated with `private, no-store`. The new `place` is derived only from the caller's own rows, which RLS already scopes, plus public TMDB data. No new table, policy or role.
- Input validation is unchanged (`titleIdsParamSchema`, at most 40 ids).
- A failed details read leaves `place: null`, so the response never invents a page (AGENTS.md section 12).

## Acceptance criteria

1. Home, Search, catalog lists, Similar, Library, the season header and every missing-poster placeholder show no rim.
2. A fully watched, rated, tracked show shows the cyan show rating with no bookmark on Home, exactly as on the Library's Watched page.
3. A tracked Up next show on Home shows the next-episode pill across the poster and the show rating (TMDB's while no season is rated). An Upcoming show shows the date pill and the same badge (F2).
4. A planned released movie shows the TMDB badge. A planned unreleased movie shows only the release pill. A watched scored movie shows the cyan score. A watched unscored movie shows the TMDB badge (F3).
5. Games follow their library page: Coming soon gets the IGDB badge + date pill, Want to play the IGDB badge, Playing/Finished the user's score or else the IGDB badge.
6. An untracked show, or a tracked show whose TMDB read failed, shows the plain TMDB badge.
7. Signed in, no TMDB badge flashes before the state loads. Signed out, the TMDB badge shows at once.
8. `/me/titles` accepts a request from an old app build, whose parser ignores `place`.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (with new `card-face.test.ts` cases per type × page, `titles.test.ts` for `place`, the `read-titles` test for tracked/untracked/failed, the upstream ceiling test, and the mobile component suites), and `pnpm build` (server code changes). No `pnpm test:db`, since database behaviour doesn't change.

## Manual test steps

1. `orb start`, `pnpm exec supabase start`, `pnpm dev:docker`; start the app on the iOS simulator (`expo start --clear`).
2. Sign in with a non-`.test` account. Mark every aired episode of one show watched, rate an episode, and keep the show tracked.
3. Library → Shows → Watched: note the cyan show rating badge. Open Home and find the same show in a row: the same cyan badge, the same pill spanning the poster, no rim.
4. Track a show that is partly watched. Home and Library Up next both show the same stretched next-episode pill and no badge.
5. Plan an unreleased movie: Home shows only the date pill, as on Coming soon. Watch and score a released movie: the cyan score on both.
6. Set games to Want to play (one unreleased), Playing and Finished. Each card matches its Library page.
7. Stop tracking the show from step 2: its Home card goes back to the plain TMDB badge.
8. Open a title screen and the season screen: the posters have no rim. Find a title with no poster: a flat placeholder.
9. Sign out: Home cards show TMDB/IGDB badges right away. Sign back in on a slow network (Network Link Conditioner): no badge until the state loads, then the right one.
10. Repeat steps 3 and 4 on the Android emulator.

## Commits (one branch `feat/mobile-card-parity`, one PR)

1. `feat(core): add a show's library place to the v1 title state`
2. `feat(web): place tracked shows in /me/titles`
3. `refactor(mobile): build card badges and pills from one card face`
4. `feat(mobile): draw catalog cards with the library card overlay`
5. `feat(mobile): drop the rim from posters`
6. `chore(release): 0.0.110`
