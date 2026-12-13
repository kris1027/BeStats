# More trailers on title pages

## Goal

Show up to five trailers on a movie, show or game page instead of one. TMDB and IGDB already send every video in the request each page makes today, so this needs no new upstream call. It continues the media detail redesign on `feat/media-detail-redesign` (prompts/media-detail-redesign.md, decision 10).

## Inspected code

- `apps/server/lib/tmdb/extras.ts`: one `append_to_response=videos,...` request, `include_video_language=en,null`.
- `apps/server/lib/tmdb/normalize-extras.ts`: `pickTrailer` keeps one video: YouTube only, key checked against `YOUTUBE_VIDEO_KEY`, `Trailer` before `Teaser`, then official first, then newest `published_at` (spec 0022, AC-11).
- `apps/server/lib/igdb/normalize.ts`: `pickGameTrailer` keeps the lowest IGDB id among videos named "trailer" and not "gameplay", with a safe YouTube id (spec 0031, AC-4).
- `packages/core/src/tmdb/types.ts` (`Trailer`, `MovieExtras.trailer`) and `packages/core/src/igdb/types.ts` (`GameVideo`, `GameDetail.trailer`).
- `packages/core/src/api/v1/extras.ts` (`v1TitleExtrasSchema.trailer`), `packages/core/src/api/v1/game.ts` (`trailer`), and `apps/server/lib/api/v1/extras.ts`, which maps it.
- `apps/mobile/src/features/titles/trailer-card.tsx` (`TrailerCard`, `hasTrailer`); the three screens' media sections; `screenshot-row.tsx` (a `HorizontalRow` of 290pt tiles); `ui/open-link.test.tsx`.
- Tests: `lib/tmdb/extras.test.ts`, `lib/igdb/normalize.test.ts`, `lib/igdb/games.test.ts`, `app/api/v1/extras.test.ts`.

## Skills used

None beyond the repo's AGENTS.md files. No schema, migration or Supabase work.

## Decisions and assumptions

1. **Additive API field.** Both `/api/v1/{movies|shows}/{id}/extras` and the game detail gain `trailers`, an array of at most `V1_TRAILER_LIMIT` (5) `{ key, name }`, with `.default([])`. `trailer` stays and equals `trailers[0] ?? null`, so older apps are unchanged. A new app on an older server gets `[]` and falls back to `trailer` (`titleTrailers(trailers, trailer)` in the app).
2. **TMDB selection.** One ordered list instead of one pick:
   - YouTube videos with a valid key, deduplicated by key.
   - Every `Trailer` first, then every `Teaser`; inside each type, official first, then newest.
   - Cut to five.
   - Clips, featurettes and behind-the-scenes videos stay out, because they aren't trailers.
   - `pickTrailer` becomes `pickTrailers`, and the single trailer is its head, so today's choice of first trailer doesn't change.
3. **IGDB selection.** The same filter as today (name says "trailer" and not "gameplay", safe key), sorted by IGDB id, deduplicated by key, cut to five. `pickGameTrailers`; its head is today's trailer.
4. **App, one trailer.** Exactly today's full-width card and label ("Play the {title} trailer on YouTube").
5. **App, two or more.** A `HorizontalRow` of cards, each the screen width minus 64pt, so the next card peeks in to show the row scrolls:
   - Each card has the play glyph and its own name.
   - Each card is a link named "Play {name}, {title}, on YouTube".
   - The section tab and heading read "Trailers" (movie and show). On a game, the Media section's heading reads "Trailers".
6. **Artwork.** Every card shows the title's own artwork (backdrop, else poster or cover), as today. A per-video YouTube thumbnail would contact YouTube before a press, which `youtubeWatchUrl`'s rule forbids (nothing reaches YouTube until the button is pressed). The cards differ by name only.
7. **Limit lives in core** as `V1_TRAILER_LIMIT`, next to `V1_MORE_LIKE_THIS_LIMIT`, and the schema enforces it with `.max`. *As built:* it is `TRAILER_LIMIT` in `packages/core/src/catalog/trailer.ts`, beside `YOUTUBE_VIDEO_KEY`, because the TMDB and IGDB normalizers that pick the trailers read it as well as the v1 schema, and `catalog/trailer.ts` is core's one home of the trailer rules (packages/core/AGENTS.md, API contracts).
8. **Specs 0022 AC-11 and 0031 AC-4** said "one trailer". This plan replaces that rule; the JSDoc on the pickers cites this plan.

## Expected files

- Core:
  - `packages/core/src/tmdb/types.ts`
  - `packages/core/src/igdb/types.ts`
  - `packages/core/src/api/v1/extras.ts` and `game.ts` (with their tests)
  - `packages/core/src/tracking/messages.ts` (the "Trailers" label, if it lives in copy)
- Server:
  - `apps/server/lib/tmdb/normalize-extras.ts`
  - `apps/server/lib/igdb/normalize.ts`
  - `apps/server/lib/api/v1/extras.ts`
  - the tests listed above
- App:
  - `apps/mobile/src/features/titles/trailer-card.tsx` (adds `TrailerRow`, `titleTrailers`)
  - `movie-screen.tsx`, `show-screen.tsx`, `game-screen.tsx`
  - the screen tests, `ui/open-link.test.tsx`
  - `features/titles/AGENTS.md`
- Test fixtures that build extras or game details gain `trailers`.

## Requirements

- R1: The server returns up to five trailers in the order of decisions 2 and 3, each with a key that matches `YOUTUBE_VIDEO_KEY` and no duplicate keys.
- R2: `trailer` always equals the first of `trailers`, or null when there are none.
- R3: The app shows one card for one trailer, a scrolling row for two to five, and no section for none.
- R4: An older server answer without `trailers` still shows its one `trailer`.
- R5: Nothing loads from YouTube until a card is pressed.

## Security considerations

- Every key is checked three times: by the normalizer, by the v1 schema regex (added to the game schema too, which lacks it today), and by `youtubeWatchUrl` before a link opens.
- No new upstream request, and no new outside host.
- The extras answer stays `private`.

## Acceptance criteria

- AC-1: TMDB fixture with 3 trailers, 2 teasers, a clip, a Vimeo video, a bad key and a duplicate key: `trailers` lists the 3 trailers (official, then newest), then the 2 teasers. It holds no clip, Vimeo video, bad key or duplicate. `trailer` is its first.
- AC-2: A fixture with 8 eligible videos returns exactly 5.
- AC-3: IGDB fixture with gameplay and non-trailer videos and unordered ids: only the trailers, by id, at most 5, with `trailer` as the first.
- AC-4: The v1 schemas reject a sixth trailer and a bad key, and parse an answer with no `trailers` to `[]`.
- AC-5: On the movie screen, one trailer shows today's card and label, and the tab reads "Trailer". Two trailers show two links with their names, and the tab reads "Trailers". None shows no tab.
- AC-6: On the game screen, the Media section lists every trailer before the screenshots.
- AC-7: Pressing a card opens `https://www.youtube.com/watch?v={key}` for that card.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (core, server, mobile), `pnpm build` (server code changes).

## Manual test steps

1. Run `pnpm dev:docker`, then Metro with `npx expo start --dev-client` in `apps/mobile`, then open the app on the iOS simulator.
2. Open Inception (`bestats://movies/27205`). The tab reads "Trailers", the row scrolls sideways with the next card peeking, and each card shows its name. Tap one: YouTube opens that video.
3. Open a title with one trailer. It shows a single full-width card and the "Trailer" tab, as before.
4. Open a title with none. No trailer tab or section appears.
5. Open The Witcher 3 (`bestats://games/1942`). Media lists the trailers row, then Screenshots.
6. With VoiceOver, each card reads "Play {name}, {title}, on YouTube", link.

## Deployment

The server should deploy before the app ships, as for `seasonProgress`. Either order is safe, since the field defaults to `[]` and the app falls back to `trailer`.
