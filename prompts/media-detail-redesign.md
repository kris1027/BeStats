# Media detail redesign (direction 1b, Immersive)

## Goal

The movie, show and game screens take the layout of Claude Design's `Media Detail 1b.dc.html` (project `74e96144-8fa1-4999-b74b-a7ff2d8ab7ea`, direction 1b "Immersive"): full bleed artwork with the title set over it, a stat strip (community, yours, size), a status control, an Up next card on shows, a section bar pinned under the header, then Overview, Seasons, Trailer or Media, Cast, Similar and Details. The project's rules win wherever the design and they disagree (the decisions below, settled with the owner in a grilling session on 2026-12-11).

Done when all three screens draw the new layout on iOS and Android with every state (loading, error, empty, missing image, signed out, gated), the checks pass, and the simulator walk through below holds.

## Inspected code

- Design: `Media Detail 1b.dc.html` (markup and the `MEDIA` sample data), `support.js`, `img/s-se2.png`, `img/w-shot1.png`, `img/w-shot2.png`, read through DesignSync.
- `apps/mobile/src/features/titles/`: `movie-screen.tsx`, `show-screen.tsx`, `game-screen.tsx`, `title-header.tsx` (`TitleScroll`: Reanimated scroll view, backdrop under a transparent native header that fades solid, 1:1 stretch, Reduce Motion and Reduce Transparency paths, `OverBackdrop`), `title-backdrop.tsx`, `title-header-fade.tsx`, `detail-header.tsx` (`DetailHeader` with the hanging poster, `DetailSection`), `title-details.tsx` (`Overview`, `Tagline`, `CrewLines`, `FactsPanel`, `movieFacts`, `showFacts`), `title-extras.tsx` (`TrailerButton`, `WhereToWatch`, `MoreLikeThis`, `MoreLikeThisSlot`, `ageRatingOf`), `cast-row.tsx`, `screenshot-row.tsx`, `show-tracking.tsx`, `show-seasons.tsx`, `native/season-rows*.tsx` and `season-rows-props.ts`, `native/score-sheet*.tsx` (already has Clear rating), `tracking-gate.tsx`, `title-states.tsx`, and the folder's `AGENTS.md`.
- `packages/core/src/api/v1/`: `movie.ts` and `show.ts` (`tmdbRating`, `tmdbVoteCount` already present), `game.ts` (`communityRating`, `communityRatingCount`, `platforms`, `storyline` already present), `titles.ts` (`v1ShowTitleStateSchema`: `progress`, `seasonRatings`, `showRating`, `place` added with `.nullable().default(null)`), `extras.ts` (one `trailer`, `ageRating`, `watch.stream|free|rentOrBuy`, `recommendations` with `communityRating`).
- `packages/core/src/tv/progress.ts` (`showProgress`, aired regular episodes only) and `apps/server/lib/tracking/commands/read-titles.ts` (reads every episode row of the show, specials included, then `showProgress`).
- `apps/server/lib/tracking/AGENTS.md` (show tracking is one on/off choice; Up next placement offers the first aired episode after the furthest watched), `apps/mobile/AGENTS.md` (layers, React Compiler, tokens, FlashList, plate rule, native controls, additive v1 fields), `packages/core/AGENTS.md` (Design rules: plate rule, flat content panels, the three meaning colours).

## Skills used

`grilling` (decisions), `expo-router` (header options), `expo-animation` (the pinned bar and scroll to section on the UI thread, Reduce Motion), `react-native-testing` (screen tests), `vercel-react-native-skills` and `react-native-best-practices` (scroll performance). Expo SDK 58 and Reanimated docs through Context7 before writing code that uses them.

## Decisions and assumptions

1. **Scope**: movie, show and game screens, all through `TitleScroll`. The season, screenshots and every other screen stay as they are.
2. **Fidelity**: the design gives layout, hierarchy and sections; NativeWind tokens, native controls (`PlatformButton`, the native score sheet, native season rows) and the existing header behaviour stay. Any new colour goes into `packages/core/src/tokens.ts` and must pass `tokens-contrast.test.ts`.
3. **Score colours**: rings stay, the red to green scale does not. The community ring and Similar badges are `rating-tmdb` amber, the user's ring `score-personal` cyan (the three meaning colours).
4. **No artwork tint**: the artwork fades into the existing page background; no colour extraction library.
5. **Hero**: no poster. The title (Inter 800, about 38pt, balanced wrap, capped Dynamic Type) with the meta line and chips sits over the bottom of the artwork, where a fade to the page background (token based) holds 4.5:1 against the worst case artwork; a test measures it as `tokens-contrast.test.ts` does. With no backdrop the hero falls back to the poster as artwork at a shorter height with the solid header. The native header keeps its back button, its fading title, the 1:1 stretch on pull and the Reduce Motion and Reduce Transparency paths. No ••• menu.
   - Meta line: movie `release date · runtime`; show `first–last year · n seasons · n episodes` (regular seasons and their episodes); game `release date`. Missing parts drop out.
   - Chips: age rating (from extras, appears when extras arrive, absent when they fail), genres, show status (Ended or Returning Series as TMDB names it). Chips are opaque plates over artwork (the plate rule), not the design's 14% glass.
6. **Stat strip** (a flat `GroupedSurface` row of up to three cells):
   - Community: amber ring with the score (one decimal), label from the vote count (`19.3K votes`, compact `Intl` formatting fixed to `en`), "No votes" when null or zero. `role="img"` label "TMDB rating 9.0 out of 10, 19,300 votes" (IGDB on games).
   - Yours: cyan ring and score, a 44pt button that opens the existing native score sheet. A dashed ring with "+" and "Rate it" when unscored. States: signed out "Sign in to rate" (opens sign in); movie without a watch mark "Watch to rate" (disabled, says why); unreleased "Not released" (disabled); show: the calculated show rating, display only, "Not rated" when null; game: rates behind its release gate as today.
   - Size: movie runtime, show aired regular episodes (`progress.total`, or the cell drops when progress is null or none aired), game platform count. A missing value drops the cell and the strip shows two.
7. **Status control**: a segmented row of `PlatformButton`s in the segment's frame (one pressed). Movie: Plan to watch / Watched (planning a watched movie drops mark and score with Undo, unchanged). Game: Want to play / Playing / Finished behind its release gate, unchanged writes. Show: one full width toggle, "Track show" ↔ "Tracking", whose second press is Stop tracking with Undo, unchanged write; the copy comes from core's `SHOW_TRACKING_COPY`, adding a `trackShow` label. Signed out, `TrackingGate` takes the control's place; its loading and error with Retry stay.
8. **Up next card** (signed in, tracked show, `place` not null): driven by `place`, so it always agrees with the Library.
   - `watchlist`: "Up next", `S2 E5`, the episode's season poster (or `SeasonPlate`), progress bar `progress.watched / progress.total` with "18 of 62 episodes", a 48pt ✓ button that marks that episode watched through the existing episode write (toast with Undo, haptic, optimistic and reverted on error).
   - `upcoming`: "Upcoming", `S5 E1 · Mar 4, 2027` as a UTC day or "Date TBA", no ✓.
   - `watched`: "Finished" or "Caught up", full bar, no ✓.
   - Progress null (catalog down): the card shows the tracked state without a count; `none_aired` shows the empty text "No episodes have aired yet". No card when `place` is null.
9. **Section bar**: horizontally scrolling text tabs (Overview, Seasons, Trailer or Media, Cast, Similar, Details), only for sections that render content. It pins under the native header with a Reanimated transform driven by the scroll offset (a ScrollView `stickyHeaderIndices` header has no offset for the header that overlays the content here). Tapping scrolls the section to just below the bar (animated, instant under Reduce Motion); the lit tab follows the scroll (the section whose top crossed the bar; the last tab at the end). White text and a 2pt white underline, never cyan. `accessibilityRole="tablist"` with `tab` children and `selected` state, 44pt tall targets, a visible focus on Android keyboard. The bar is solid page background when pinned (it sits under the solid header).
10. **Trailer**: one 16:9 card, the backdrop with a play glyph and the trailer's name, opening `youtubeWatchUrl` through `useOpenLink` as today. No duration. Its tab is "Trailer" on movies and shows. Games: the tab is "Media" and the section holds the trailer card and the existing screenshots, drawn larger (290 by 163 at a 390 wide phone, scaled to the width) with their screenshots route unchanged. A title with no trailer and no screenshots has no tab and no section.
11. **Overview**: tagline (italic), the text clamped to 6 lines with More / Less (`accessibilityRole="button"`, label says which); games add the Story heading and storyline when expanded (always visible when there is no summary). Then `CrewLines` as a two column label/name list, then Where to watch (movies, shows) grouped by Stream, Free, Rent or buy as text chips, with the existing region and JustWatch credit line, or Where to play (games) listing platforms. Each extras read keeps its own error line with Try again.
12. **Seasons** (shows): the native rows gain an `n/m` count and a thin progress bar from a new per season list (decision 13). Specials show "n watched" and no bar. Rows still push the season screen.
13. **API change (the only one)**: `v1ShowTitleStateSchema` gains `seasonProgress: z.array(z.object({ seasonNumber, watched, aired: nullable })).default([])`, computed by a new pure core function beside `showProgress` (`seasonProgress` in `tv/progress.ts`, same aired and UTC rules). For a regular season, `aired` counts its aired episodes and `watched` the aired ones the user marked. For season 0, `getShowEpisodes` reads no specials, so `aired` is null and `watched` counts the user's watched special rows; specials never feed `progress`. `.default([])` keeps an app reading an older server working (apps/mobile/AGENTS.md, BeStats rules), and an old app drops the key. The vote counts need no change: `tmdbVoteCount` and `communityRatingCount` exist.
14. **Cast**: 104 by 136 rounded tiles with name and character, the missing image placeholder kept. **Similar**: 120 by 170 poster cards with an amber score badge (opaque plate over the poster), title and year; reuses the cards feature's face where it fits, keeping long press menus. **Details**: a two column grid of flat `GroupedSurface` tiles; a long value (production companies, release dates) spans both columns.
15. **States**: loading draws a skeleton of the hero, strip and status control inside `TitleRead` (`ui/skeleton.tsx`, pulse off under Reduce Motion); a failed title read keeps `TitleReadError`; each section's own read keeps its inline error with Try again; missing images use the existing placeholders.
16. **Not built**: per title tint, red to green scores, a custom rating sheet, a multi video carousel with durations, show statuses, notes, the ••• menu and the design's own tab bar (native tabs stay).

## Expected files

New (all `apps/mobile/src/features/titles/` unless noted):
- `title-hero.tsx`: title, meta line and chips over the artwork, and the no backdrop fallback.
- `stat-strip.tsx` with `score-ring.tsx` (an SVG ring, `react-native-svg`, community or personal tone).
- `status-control.tsx`: the movie and game segments and the show toggle.
- `up-next-card.tsx`.
- `section-bar.tsx` and `section-nav.ts` (section registry, measured offsets, scroll to, active tab).
- `trailer-card.tsx`.
- `title-skeleton.tsx`.
- Tests beside each: `stat-strip.test.tsx`, `status-control.test.tsx`, `up-next-card.test.tsx`, `section-bar.test.tsx`, `title-hero.test.tsx`.
- `packages/core/src/tv/progress.ts` (add `seasonProgress`) and `progress.test.ts` cases.

Changed:
- `movie-screen.tsx`, `show-screen.tsx`, `game-screen.tsx`: the new order of sections.
- `title-header.tsx`: hero height for the new hero, the section bar's pin offset and scroll to section, keeping the header behaviour.
- `detail-header.tsx`: the poster overlay leaves these screens (kept only if another screen still uses it; otherwise removed).
- `title-details.tsx`: `Overview` clamp with More / Less, credits as rows, `FactsPanel` as the two column grid.
- `title-extras.tsx`: Where to watch as grouped chips, `TrailerButton` replaced by `TrailerCard`, `MoreLikeThis` cards with the badge.
- `cast-row.tsx`, `screenshot-row.tsx`, `show-tracking.tsx` (into the status control and card), `show-seasons.tsx` with `native/season-rows.tsx`, `native/season-rows.android.tsx`, `native/season-rows-props.ts` (count and progress).
- `packages/core/src/api/v1/titles.ts` (`seasonProgress`), `packages/core/src/tracking/messages.ts` (new copy: Rate it, Watch to rate, Not released, Sign in to rate, Up next, Upcoming, Caught up, Finished, Track show, More, Less, No votes), `apps/server/lib/tracking/commands/read-titles.ts` and its test.
- Possibly `packages/core/src/tokens.ts`, `apps/mobile/src/global.css`, `apps/server/app/tokens.generated.css` (`pnpm tokens`) if the hero fade needs a token.
- `apps/mobile/src/features/titles/AGENTS.md` through `/sync` after the change.

## Requirements

- R1: Every value shown comes from the catalog or the user's state; a missing value hides its element, never a placeholder number.
- R2: Community scores are amber and labelled with their source; the user's are cyan; neither is drawn in the other's colour or a scale.
- R3: Show progress, the size cell and Up next count aired regular episodes only; UTC days; zero aired shows the empty text, never a division.
- R4: Every control is at least 44pt, labelled for screen readers, and states its disabled reason.
- R5: Every write goes through the existing hooks, keeps its toast, Undo, haptic and revert on error; no false success.
- R6: Reduce Motion: no stretch, no animated scroll, no pulse. Reduce Transparency: solid header, opaque plates.
- R7: No colour literal outside `tokens.ts`; no `useMemo`, `useCallback` or `memo`; every image `expo-image`; `Text` from `@/ui/text`; icons from `@/ui/icons`; React Compiler compiles every file.
- R8: Scrolling stays on the UI thread (Reanimated shared values for the header, stretch and pinned bar); the active tab updates without rendering the whole screen on each frame.

## Security considerations

- No new route and no new write. `seasonProgress` rides on `/api/v1/me/titles`, which already authenticates the bearer, reads the caller's rows under RLS and answers `private`; it carries only the caller's own counts.
- The new core function is pure (`purity.test.ts`). No token, session or personal data in logs. External links still go only through `useOpenLink`.

## Acceptance criteria

- AC-1: Movie, show and game screens draw hero, stat strip, status control (or the sign in gate), section bar and their sections in the design's order, on iOS and Android.
- AC-2: The rings follow decisions 3 and 6, including every "Rate it" state.
- AC-3: The section bar pins under the header, scrolls to the tapped section, lights the section in view, and lists only sections with content.
- AC-4: The Up next card follows decision 8 for each `place` page and marks the episode with Undo.
- AC-5: Season rows show `n/m` and a bar from `seasonProgress`; specials show watched count only.
- AC-6: An app on this build reading a server without `seasonProgress` still renders (rows without counts).
- AC-7: Loading skeleton, title error, per section errors with Try again, missing images, and signed out states all render.
- AC-8: The hero title holds 4.5:1 over the worst case artwork fade (test).

## Automated checks

From the repo root: `pnpm typecheck`, `pnpm lint`, `pnpm test` (new component tests, `progress.test.ts` for `seasonProgress`: specials excluded, unaired and undated excluded, per season sums equal `progress`; `read-titles` test; the existing title screen, boundary, token and React Compiler tests), `pnpm build` (server code changes). `pnpm test:db` is not needed (no schema change).

## Manual test steps

1. `orb start`, `pnpm exec supabase start`, `pnpm dev:docker`; in `apps/mobile` `npx expo start --dev-client --clear`; open the iOS Simulator through the device tools.
2. Signed out, open Inception: hero with title, meta and chips; community ring amber with votes; middle cell "Sign in to rate"; Sign in to track in place of the control; tap each section tab and watch the scroll and the lit tab; pull down to stretch the artwork.
3. Sign in, open Inception: tap Plan to watch, then Watched; the "Rate it" ring enables; rate 8 in the native sheet; the ring turns cyan 8. Tap Plan to watch: mark and score go, Undo restores them.
4. Open a movie with a future release date: "Not released", only Plan to watch available.
5. Open Breaking Bad: Track show; Up next shows the next episode with its season poster; tap ✓, toast with Undo; the bar and the season row count advance. Catch up a short show and see "Caught up" or "Finished". Stop tracking with Undo.
6. Season rows: counts and bars match the season screen; Specials shows only a watched count.
7. Open The Witcher 3: status segment with the release gate, Media tab with trailer and larger screenshots (tap one opens the screenshots modal), Where to play, Details grid with release dates spanning both columns.
8. Settings > Accessibility: Reduce Motion (no stretch, tab taps jump), Reduce Transparency (solid header, opaque chips), large Dynamic Type (hero title wraps, no clipping); VoiceOver reads the rings, the tabs and the disabled reasons.
9. Turn the network off on a loaded title: extras and state sections show their own errors with Try again; the title stays.
10. Android emulator (`adb reverse` for 8081, 3000, 54321): repeat steps 2, 3 and 5.

## Rollout note

`seasonProgress` is additive with `.default([])`, so server and app can ship in any order; still, deploy the server first so the app shows counts from day one. Deployment is not part of this work unless asked.

## Amendment (as built, 2026-12-13)

Settled with the owner while building, or found in review; the code follows these where they differ from the decisions above.

- **Decision 3**: reversed by [community-rating-scale.md](community-rating-scale.md): community rings take the red, amber, green scale.
- **Decision 5**: with no backdrop the poster (a game's cover) is the hero at `posterHeroHeight` (0.75 × width) under the solid header; trailer cards fall back to the same poster or cover.
- **Decision 6**: "No votes" shows no ring at all, and a show with no calculated rating reads "Not rated" with no ring; the dashed "+" ring is only the "Rate it" invitation ([score-ring-everywhere.md](score-ring-everywhere.md), decision 6). A game that is not Playing or Finished reads "Play to rate", the game's own form of "Watch to rate" (`lib/tracking/AGENTS.md`, Games). The compact vote count is built by hand (`formatVoteCountCompact`), not with `Intl`'s compact notation, whose output differs between Node and Hermes ICU builds.
- **Decision 7**: the owner's calls on 2026-12-13: the movie and show buttons fill the row (`PlatformButton` `fill`), the game's three keep their labels' widths, and no panel sits behind the buttons (`StatusButtons` in `tracking-block.tsx`, renamed from the planned `status-control.tsx`).
- **Decision 8**: the ✓ is not optimistic. The next episode is the server's `place`, so the card waits for the answer, then reloads the title state and the season; it still never shows a false success. It shares `useEpisodeMarkWrite` with the season screen's rows.
- **Decision 9**: the section bar lives in `section-nav.tsx` (one file, not `section-bar.tsx` and `section-nav.ts`); a tab focused by a hardware keyboard draws the `color-ring` outline.
- **Expected tests**: `stat-strip.test.tsx`, `tracking-block.test.tsx`, `up-next-card.test.tsx`, `section-bar.test.tsx`, `title-hero.test.tsx`, plus `section-nav.test.ts` for the worklets.
