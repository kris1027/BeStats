# Verify: Native Android sheets · spec 0041 · updated 2026-12-08
_Steps derived from spec 0041 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Setup: local stack (`orb start`, `pnpm exec supabase start`), `pnpm dev:docker`, Metro (`npx expo start --dev-client` in `apps/mobile`), the Android emulator with `adb reverse` for 8081, 3000 and 54321, signed in. The iOS simulator for AC-8.

## UI / manual
- [x] Search tab, header: a filter icon button shows; TalkBack reads "Filters" (with a count, "Filters, 2") → AC-5
- [x] Filters opens the sheet fully expanded with a drag handle; Done, a drag down, a tap outside and system back each close it (the filters view fills the screen, so it has no outside to tap; owner accepted Done, drag and back for it on 2026-12-09) → AC-5
- [x] Pick a genre, a year and a rating: the search follows, the icon's badge counts them, the sheet's Clear filters resets them and then disables itself → AC-5
- [x] Games, Filters, Platforms row: the platforms view opens inside the sheet; system back and the back arrow both return to the filters view (the sheet stays open) → AC-6
- [x] Type "switch": the list narrows; with the on screen keyboard showing, the list is not covered (checked with Gboard on 2026-12-09) → AC-6
- [x] Tick 20 platforms: the rest dim and refuse a tap, "Up to 20" shows; Done; results and the badge follow → AC-6
- [x] Reopen Filters: it lands on the filters view; open Platforms, the name search is empty → AC-6
- [x] Unwatched released movie, Mark watched: the score sheet opens on its own, fully expanded, drag handle, above the tab bar → AC-2
- [x] Pick 8: one PUT `/api/v1/me/movies/{id}/rating` in the server log, the sheet closes, the page shows 8 in the personal cyan; reopen, 8 is filled → AC-3, AC-4
- [x] Score sheet closes by Done, drag, outside tap and system back with no write in the server log → AC-3
- [x] Clear rating: the page reads "Not rated" → AC-4
- [x] Game page, Finished: the sheet opens on its own; a score saves → AC-2, AC-4
- [x] Season page, an episode's Rate button opens the sheet → AC-2
- [x] Upcoming episode with a stored score (long press, Rate): the "Airs …" line shows, the scores are disabled, Clear rating works (the app cannot make this state; owner accepted the gate on NCIS S24 E9 and Clear on a released title as cover on 2026-12-09) → AC-4
- [x] Airplane mode, pick a score: the error toast with Retry shows and the page keeps the old score → AC-4
- [x] TalkBack on, both sheets: each score reads "Score {title} {n}" and the picked one as checked/selected; Clear rating, Done, every chip with its state, the Platforms row, "Back to filters" (no glyph), each platform as "{name}, checkbox, checked/not checked"; swiping past the last item stays in the sheet → AC-7
- [x] Same steps on the iOS simulator: the same words, caps, states and saved results; only control types differ (iOS: the word "Filters (n)", menu pickers, toggles) → AC-8

## Value sourcing (one step per row)
- [x] Current score, title and gate note come from the screen: an episode, a movie and a game each show their own title in the score names and only the episode before air shows the note → AC-2, AC-4
- [x] Score names are `scoreLabel` ("Score The Matrix 8"), Clear's is `clearRatingLabel` ("Clear rating for The Matrix") → AC-7
- [x] A pick or clear goes through the screen's tracking mutation (server log shows the PUT for that title) → AC-4
- [x] Filters choices, counts and notes come from `FiltersModel` (the IGDB rating note on games, the TMDB vote note on shows and movies) → AC-5
- [x] Platform rows, checked, disabled and the cap hint come from `platformRows` and `pickerCapHint` (cap 20, `IGDB_MAX_FILTER_IDS`) → AC-6
- [x] Sheet words match `NATIVE_COPY` on both platforms (Your score, Done, Filters, Platforms, Back to filters) → AC-8
- [x] Colours come from tokens: popover sheet, personal cyan picked score, secondary chips → AC-4, AC-5

## Commands
- [x] `grep -rnw "Modal" apps/mobile/src` → prints nothing → AC-1
- [x] `pnpm --filter @bestats/mobile exec jest src/features/search/native src/features/titles/native src/features/catalog/catalog-screens.test.tsx` → all pass → AC-4 to AC-7
- [x] `pnpm typecheck && pnpm lint && pnpm test` → pass (lint has one finding already on main in `ui/theme/stack-options.tsx`) → all

## Acceptance-criteria coverage
- AC-1: the grep command · AC-2: score sheet entry steps · AC-3: close path steps · AC-4: save, clear, gate and airplane steps · AC-5: Filters button and chips steps · AC-6: platforms view, cap, keyboard and reopen steps · AC-7: TalkBack step and the Jest tests · AC-8: iOS parity step
