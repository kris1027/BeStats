# Community ratings on a red to green scale

## Goal

Every community rating ring (TMDB, IGDB) takes its colour from a smooth red, amber, yellow-green scale by its value. The user's own and calculated ratings stay cyan. This reverses decision 3 and R2 of `prompts/media-detail-redesign.md` ("the red to green scale does not") and the "amber is always a community rating" design rule, at the owner's request on 2026-12-13. It continues PR #144 after `prompts/score-ring-everywhere.md`.

## Inspected code

- `apps/mobile/src/ui/score-ring.tsx`: `ScoreRing`, whose `community` tone draws `color-rating-tmdb` amber.
- `packages/core/src/tokens.ts`: `color-rating-tmdb` `#ffc526`, `color-score-personal` `#50c6e5`, `color-status-planned` `#29cea3`, `color-destructive` `#fb8a8a` (errors), `color-glass-plate` `#101416`, `color-grouped`.
- `packages/core/src/color/contrast.ts` (`channelsFromHex`, `contrastRatio`) and `src/tokens-contrast.test.ts`.
- `packages/core/AGENTS.md`, Design rules: the three meaning colours.
- The callers of the community ring: `CardOverlay` (posters), `CommunityCell` (stat strip), `RankedList` (Top rated), Android's `EpisodeRow`, and the About `IconKey`.

## Skills used

None beyond the repo's `AGENTS.md` files (root, `packages/core`, `apps/mobile`, `features/cards`, `features/titles`).

## Decisions and assumptions

1. **The scale is a smooth gradient** (owner's choice, 2026-12-13) through three anchor tokens in `tokens.ts`:
   - `color-rating-low`: a new red, distinct from `color-destructive`, so a low score never reads as an error
   - the existing `color-rating-tmdb` amber in the middle
   - `color-rating-high`: a new yellow-green, about `#8bd450` (owner's choice), clearly apart from the cyan score and the teal Planned green
2. **The anchors sit where scores actually fall.** Most TMDB ratings land between 6 and 8, so a straight 0 to 10 ramp would make nearly everything amber. Assumed anchors:
   - 4.0 and below: red
   - 5.5: amber
   - 7 and above: green
   - linear in between
3. **The maths is a pure function in core:** `communityRatingColor(value)` in `packages/core/src/rating-scale.ts`. It reads the three tokens and blends in sRGB, returning hex. It imports no framework (`purity.test.ts`), and the app never copies it.
4. **Only the arc takes the colour.** The number inside stays white, so text contrast doesn't change. A new test samples the scale every 0.1 from 0 to 10 and holds the arc at 3:1 (WCAG non-text contrast) on `color-glass-plate` (posters) and `color-grouped` (strip, rows).
5. **Personal stays cyan.** The user's score, the calculated season and show ratings and the "Rate it" ring keep `score-personal`. The two stay distinct because no point on the scale is cyan, and every community ring still names its source for screen readers (AGENTS.md section 9).
6. **The icon key's community ring** shows the scale's own colour at its value (6.7, about amber), so it matches the posters.
7. **The design rule changes.** `packages/core/AGENTS.md`'s meaning colours become: the community rating scale (`rating-low`, `rating-tmdb`, `rating-high`) is always a community rating, `score-personal` cyan is always the user's own score, and `status-planned` green is always Planned. The scale's tokens are borrowed by nothing else.
8. **The server's pages are unchanged.** `pnpm tokens` regenerates `tokens.generated.css` with the two new tokens, which no page reads.

## Expected files

- `packages/core/src/tokens.ts` (two tokens), `packages/core/src/rating-scale.ts` and `rating-scale.test.ts`, the `exports` map in `packages/core/package.json` if a new subpath is needed
- `apps/server/app/tokens.generated.css` (regenerated), `apps/mobile/src/global.css` (two token lines)
- `apps/mobile/src/ui/score-ring.tsx` and `score-ring.test.tsx`
- Docs: `packages/core/AGENTS.md` (Design rules), `apps/mobile/AGENTS.md` (Styling, the ring sentence), `features/titles/AGENTS.md` (the strip's ring is no longer "amber")

## Requirements

- R1: A community ring's arc colour is `communityRatingColor(value)`: red at 4 and below, amber at 5.5, green at 7 and above, smoothly blended in OKLab in between.
- R2: Personal and calculated rings stay cyan.
- R3: The arc keeps 3:1 against the plates it sits on, at every value.
- R4: The colours live only in `tokens.ts` (`design-tokens-boundary.test.ts`).

## Security considerations

UI only. No data, API or schema change.

## Acceptance criteria

- AC-1: Posters rated 7+ show green rings, around 5.5 amber, and 4 or below red. Values in between blend.
- AC-2: The stat strip's TMDB/IGDB ring follows the same scale. "Your rating" stays cyan.
- AC-3: Top rated rows, Android episode rows and the icon key use the scale.
- AC-4: `pnpm test` holds the arc at 3:1 across the whole scale.

## Automated checks

`pnpm tokens`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (scale anchors, blending, clamping, 3:1 sweep, the ring's arc colour per tone), and `pnpm build` (the generated CSS changes).

## Manual test steps (iOS simulator)

1. `pnpm dev:docker`, then in `apps/mobile` run `npx expo start --dev-client --clear`.
2. Home: compare a high rated show (7+, green), a middling one (about 5.5, amber) and a low one (red, if a list has one; Search with a low minimum rating helps).
3. Open Inception (8.4): the TMDB ring is green, and "Your rating" stays cyan.
4. Open Breaking Bad S1 and the show page: the personal rings stay cyan.
5. Account › About: the icon key's community ring is amber.

## Amendment 2026-12-13

At the owner's request a good 7 reads green: `color-rating-high` moved from the yellow-green `#8bd450` to `#4cdc5c` (`oklch(0.79 0.21 145)`, 25 degrees of hue from the teal Planned), the stops moved from 4, 6.5, 8.5 to 4, 5.5, 7 (the TMDB and Metacritic reading of green from 7), and the blend runs in OKLab instead of sRGB so the amber to green middle stays clean, not olive.
