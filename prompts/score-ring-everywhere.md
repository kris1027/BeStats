# One score ring everywhere

## Goal

The title pages' new `ScoreRing` (the amber or cyan ring filled to its share of 10) becomes the app's one way to show a score. Poster cards, the season rating line, the show's season rows (SwiftUI and Compose), Android's episode TMDB rating, Home's Top rated list and the About icon key all draw it, and the old star pills go. This continues PR #144 (`feat/media-detail-redesign`).

## Inspected code

- `apps/mobile/src/features/titles/stat-strip.tsx`: `ScoreRing` (50pt, 4.5pt stroke, SVG through `react-native-svg`, dashed outline when the value is null), `CommunityCell`, `PersonalCell`.
- `apps/mobile/src/features/cards/card-overlay.tsx`: the corner badge is a compact `GlassPill` led by `RatingStar`, with `tone="score"` for the user's own value.
- `apps/mobile/src/features/cards/card-face.ts`: `CardBadge` (`tone`, `text`, `label`), built by `communityBadge`, `personalBadge` and `showFace`. It carries no number.
- `apps/mobile/src/ui/glass-pill.tsx`: `GlassPill`, `RatingStar`, `CommunityRatingBadge` (used only by `features/titles/episode-row.tsx`), `PersonalScoreBadge` and `CalculatedRatingBadge` (used only by tests).
- `apps/mobile/src/features/titles/rating-line.tsx`: `RatingLine`, a star and the value in cyan (the season page's rating line, in `season-controls.tsx`).
- `apps/mobile/src/features/titles/native/season-rows.tsx` and `.android.tsx`: an SF Symbol star with the text in SwiftUI, and a `★ 7.4` `Text` in Compose. Both already host React Native in `RNHostView matchContents` (the poster). `season-rows-props.ts`: `rating: string | null`.
- `apps/mobile/src/features/catalog/landing-section.tsx` (`RankedList`): "TMDB 7.4" as amber text.
- `apps/mobile/src/features/account/icon-key.tsx`: the amber and cyan stars for "community rating" and "your score".
- `apps/mobile/src/features/titles/native/episode-list.tsx`: each iOS episode row's own score as an SF Symbol star and cyan text (found during the runtime check; it gets the `inline` ring too, through a new `rating` field on `EpisodeActions`).
- Not changed: the Rate buttons (`season-episode.tsx` `PlatformButton` with the star icon, the iOS episode list's swipe and button). They are controls that open the score sheet, not score displays.

## Skills used

None beyond the repo's `AGENTS.md` files (root, `apps/mobile`, `features/cards`, `features/titles`, `features/catalog`, `features/account`, `packages/core` design rules).

## Decisions and assumptions

1. **One component in `ui/`.** `ScoreRing` moves from `features/titles/stat-strip.tsx` to `apps/mobile/src/ui/score-ring.tsx`, because cards, catalog, account and titles all draw it, and the lowest shared layer is `ui/`. It takes a `size` preset instead of a fixed 50pt:
   - `strip`: 50pt, 4.5pt stroke, 16pt bold text (the stat strip, unchanged)
   - `card`: 30pt, 3pt stroke, 11pt bold text (owner's choice, 2026-12-13)
   - `inline`: 32pt, 3pt stroke, 12pt bold text (season rows, the rating line, the episode row, Top rated)
   - `key`: 18pt, 2.5pt stroke, no text (the icon key)

   The stroke, radius and font scale come from the preset, and the text caps Dynamic Type (`maxFontSizeMultiplier` 1.2), since the ring's width is fixed.
2. **Over artwork the ring sits on a plate.** On a poster, the ring's inside is filled with the opaque `color-glass-plate`, and the card keeps the web's shadow. This follows the plate rule: anything over artwork is opaque. Off artwork there is no fill. White text on `#101416` already passes 4.5:1.
3. **Colours stay meaning colours.** Amber `rating-tmdb` is the community rating (TMDB, IGDB), and cyan `score-personal` is the user's own score or a calculated season or show rating. The faint track ring is `color-foreground` at 14%. There is no colour scale.
4. **`CardBadge` carries the value.** It gains `value: number`, which `communityBadge`, `personalBadge` and `showFace` fill from the number they already format. The `text` stays the display string (one decimal for community and calculated ratings, the integer for a personal score), and `label` is still what a screen reader hears.
5. **Native rows host the same ring.** `SeasonRowItem.rating` becomes `{ value: number; text: string } | null`, and both platforms draw `<RNHostView matchContents><ScoreRing size="inline" tone="personal" … /></RNHostView>` where the star was. The row's spoken sentence doesn't change. There is no SwiftUI or Compose copy of the ring.
6. **Null stays null.** No rating draws no ring on cards, season rows, the episode row and Top rated (absent is not zero). The rating line keeps its "Not rated" text. The dashed "+" ring stays only on the stat strip's "Rate it" cell.
7. **The old pills go.** `CommunityRatingBadge`, `PersonalScoreBadge`, `CalculatedRatingBadge` and `GlassPill`'s `score` tone are removed, along with `SURFACES.score` if nothing else reads it. `RatingStar` stays, for the Rate buttons only. `GlassPill` stays for the date and next episode pills.
8. **The icon key** shows a small amber ring and a small cyan ring, each two thirds full. Core's words don't change.
9. **A ring that gains a score remounts its track.** react-native-svg keeps a dash pattern once set, so the stat strip's dashed "Rate it" ring kept dashes after scoring (seen in the simulator). The track circle is keyed by its state.

## Expected files

- New: `apps/mobile/src/ui/score-ring.tsx` and `apps/mobile/src/ui/score-ring.test.tsx`
- `apps/mobile/src/features/titles/stat-strip.tsx` (imports the ring, `RING` from the preset)
- `apps/mobile/src/features/cards/card-face.ts` and `card-overlay.tsx` (and their tests)
- `apps/mobile/src/features/titles/rating-line.tsx`, `episode-row.tsx`, `show-seasons.tsx`, `native/season-rows-props.ts`, `native/season-rows.tsx`, `native/season-rows.android.tsx`
- `apps/mobile/src/features/catalog/landing-section.tsx`
- `apps/mobile/src/features/account/icon-key.tsx`
- `apps/mobile/src/ui/glass-pill.tsx`, `glass-pill.test.tsx`, `ui/native/liquid-surface.test.tsx`, `ui/glass/plate.tsx` (if `SURFACES.score` goes)
- `packages/core/src/format.ts` (a comment that names `PersonalScoreBadge`)
- Docs: `apps/mobile/AGENTS.md` (Styling: the score pill sentence), `features/cards/AGENTS.md` (the badge is a 30pt ring), `features/titles/AGENTS.md` (`ScoreRing` lives in `ui/`)

## Requirements

- R1: Every score display in the app draws `ScoreRing`, which is defined once.
- R2: The poster badge is a 30pt ring on an opaque plate at `CARD_INSET`, top left. Each card's face logic (which page, whose score) doesn't change.
- R3: Season rows on iOS and Android show the cyan ring in place of the star.
- R4: Amber is always a community rating and cyan is always the user's own (AGENTS.md section 9). Values print with one decimal (community, calculated) or as integers (personal), and the ring is filled to the full-precision value.
- R5: Screen readers hear the same words as before: the badge label, the row sentence, "TMDB rating 7.4". The ring itself is hidden from them.

## Security considerations

UI only. No new data, no API or schema change, no new dependency (`react-native-svg` is already used).

## Acceptance criteria

- AC-1: Home, a catalog list, Search, More like this and Library cards show a 30pt ring in the corner: amber for a community rating, cyan for your score or show rating. There is no star pill anywhere.
- AC-2: A title with no rating and no score shows no corner badge.
- AC-3: The show page's season rows show the cyan ring with the season rating on iOS and Android.
- AC-4: The season page reads "Your season rating" with a cyan ring and "from N rated episodes".
- AC-5: Home's Top rated rows end in an amber ring.
- AC-6: About's icon key shows the two rings.
- AC-7: The stat strip looks exactly as before.
- AC-8: VoiceOver reads each card, row and line with the same words as before.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (new `score-ring.test.tsx`: the presets' sizes, fill share, the null outline, the plate fill; the updated card face, overlay and season row tests), and `pnpm build`. The React Compiler test covers the new file.

## Manual test steps (iOS simulator, then Android emulator)

1. `pnpm dev:docker`, then in `apps/mobile` run `npx expo start --dev-client --clear`.
2. Signed out, Home: every poster shows an amber ring with one decimal, filled to its share. Top rated rows end in an amber ring.
3. Sign in, rate a watched movie 8, and go back to Home and Library: that card's ring is cyan "8", filled 80%.
4. Open a tracked show with rated episodes. The season rows show the cyan ring, and the stat strip is unchanged. Open a season: the rating line has the ring.
5. Android: open a season, and the episode rows show the amber TMDB ring.
6. Account > About: the icon key shows the two rings.
7. Look at a bright poster: the ring's number stays readable. Turn on VoiceOver and swipe a card: it reads as before.
