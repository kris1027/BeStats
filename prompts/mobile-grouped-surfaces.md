# Mobile: flat grouped surfaces

## Goal

Content panels take the flat look of Account's native grouped list (SwiftUI's inset grouped `Form` on iOS, Material cards on Android) instead of the web's glass panel: one opaque grey fill, no rim, no sheen, no blur. That covers the loading skeletons (today an opaque plate with the 1.5px gradient rim), the Facts panel at the end of a title page, `Notice`, and the iOS 16 fallback of `StatePanel`. Controls and surfaces over artwork stay glass.

## Inspected

- `apps/mobile/src/features/account/account-screen.tsx`, `features/account/native/account-form.tsx` (SwiftUI `Form`, `scrollContentBackground("hidden")`, sections in the system's grouped cell fill), `account-form.android.tsx` and `grouped-rows.android.tsx` (Compose cards in `color-card`).
- `apps/mobile/src/ui/skeleton.tsx`: `Skeleton` is `PlateSolid` + `GlassPlate sheen="none"` with the default rim; `AccountSkeleton` wraps its header in `GlassPanel`.
- `apps/mobile/src/ui/glass-panel.tsx`: `GlassPanel`, now used only by `AccountSkeleton`.
- `apps/mobile/src/features/titles/title-details.tsx`: `FactsPanel` on `GlassPlate plate="panel"` (sheen and rim).
- `apps/mobile/src/ui/notice.tsx`: `GlassPlate plate="panel"`, radius 16.
- `apps/mobile/src/ui/centered-state.tsx`: `StatePanel`'s iOS 16 fallback, `GlassPlate plate="panel" shadow`.
- Other `color-card` users: `ui/native/native-form.android.tsx`, `ui/native/state-panel.android.tsx`, `features/titles/native/season-rows.tsx` (SwiftUI background) and `season-rows.android.tsx`; the cast and show placeholder tiles (`bg-card` with a border).
- Other glass: `episode-row`, `swipe-row`, `detail-header`, poster-card badge slots, `card-action-button`, `LiquidSurface` (toast, `GlassPill`, offline banner).
- `packages/core/src/tokens.ts`, `tokens-contrast.test.ts`, `packages/core/AGENTS.md` (Design rules), `apps/mobile/AGENTS.md` (Styling), `apps/mobile/src/global.css`, `ui/skeleton.test.tsx`.

## Skills used

`mattpocock-skills:grilling` (the decisions below), `expo-design-system` (token and component shape).

## Decisions and assumptions

Settled with the owner on 2026-12-07:

1. **One new token, `color-grouped` = `#1c1c1e`**, the iOS dark `secondarySystemGroupedBackground`, used on both platforms so the grey matches everywhere.
2. **Skeletons:** only the fill changes (flat `color-grouped`, no rim). Shapes, radii, the 1s pulse, Reduce Motion and the screen reader hiding stay. `AccountSkeleton`'s header panel becomes flat too.
3. **Facts** keeps its heading and label over value layout; only its surface becomes flat.
4. **Scope split:** content panels go flat (Skeleton, Facts, `Notice`, the iOS 16 `StatePanel` fallback). Controls and artwork overlays stay glass (episode and swipe rows, detail header, poster-card badges, card action buttons, `LiquidSurface`), so the plate rule and the cyan score rim are untouched.
5. **Radius:** flat panels use `radius-panel` (Notice moves from 16 to it); skeletons keep each shape's own radius.
6. **New component `ui/grouped-surface.tsx`** (`GroupedSurface`: a `View` with the `color-grouped` fill and a radius defaulting to `radius-panel`), rather than a new `PLATE_ROLES` role, so `GlassPlate` stays the one owner of glass and "flat grouped" is a second named concept. A line in `packages/core/AGENTS.md`, Design rules, records the split.
7. **Branch** `feat/mobile-grouped-surfaces`, small conventional commits, version bump asked before merge.

Assumptions (mine, say if wrong):

8. **Every native grouped container moves to `color-grouped`**, not just Account's: the Android Compose cards (`account-form`, `about-form`, `grouped-rows`, `native-form`, `state-panel`, `season-rows`) and the iOS season rows' SwiftUI background. They are the same "native grouped" surface; leaving them on `color-card` would give two greys side by side (sign in form vs. Account, season rows vs. Facts). `color-card` stays for the bordered cast and show placeholder tiles.
9. **`GlassPanel` is deleted**: after `AccountSkeleton` stops using it, nothing does.
10. **No shadow** on flat surfaces (the native grouped sections have none); the `StatePanel` fallback drops its `shadow`.
11. The web's three pages do not use the new token; `pnpm tokens` regenerates `tokens.generated.css` only so `tokens.test.ts` stays green.

## Expected files

- `packages/core/src/tokens.ts`: `color-grouped`.
- `packages/core/src/tokens-contrast.test.ts`: text colours used on panels hold 4.5:1 over `color-grouped`.
- `apps/server/app/tokens.generated.css`: regenerated.
- `apps/mobile/src/global.css`: `--color-grouped` line.
- `apps/mobile/src/ui/grouped-surface.tsx` (new), `grouped-surface.test.tsx` (new).
- `apps/mobile/src/ui/skeleton.tsx`, `ui/skeleton.test.tsx`.
- `apps/mobile/src/ui/glass-panel.tsx` (deleted).
- `apps/mobile/src/features/titles/title-details.tsx`.
- `apps/mobile/src/ui/notice.tsx`.
- `apps/mobile/src/ui/centered-state.tsx`.
- `apps/mobile/src/features/account/native/account-form.android.tsx`, `about-form.android.tsx`, `grouped-rows.android.tsx`, `ui/native/native-form.android.tsx`, `ui/native/state-panel.android.tsx`, `features/titles/native/season-rows.tsx`, `season-rows.android.tsx`.
- Review follow ups: `apps/mobile/src/ui/native/grouped-card.ts` (new, `GROUPED_CARD_COLORS` shared by the Compose cards), `ui/state-panel.test.tsx` (iOS 16 flat panel), the iOS season rows at `radius-panel` (decision 5), stale glass comments in `ui/native/state-panel.tsx` and `features/account/delete-account-screen.tsx`.
- `packages/core/AGENTS.md` (Design rules), `apps/mobile/AGENTS.md` (Styling: flat grouped surfaces, `GroupedSurface`, the `StatePanel` iOS 16 fallback wording).

## Requirements

1. `GroupedSurface` draws an opaque `color-grouped` fill with `overflow: hidden`, radius `radius-panel` unless given, passes `ViewProps`/`className` through, and draws no rim, sheen, blur or shadow.
2. `Skeleton` draws on `GroupedSurface` with its shape's radius; it no longer uses `GlassPlate`, `PlateSolid` or `Rim`. `AccountSkeleton`'s header uses `GroupedSurface` with the same padding and gap it had.
3. `FactsPanel`, `Notice` and the iOS 16 `StatePanel` fallback draw on `GroupedSurface` with their current padding, gaps, roles and live regions unchanged.
4. Every native grouped container listed in assumption 8 reads `color-grouped`.
5. No colour literal outside `tokens.ts` (boundary test).
6. No other glass surface changes.

## Security considerations

None: presentation only, no data, routes, auth or storage change.

## Acceptance criteria

- AC-1 Skeletons on Home, a title page, Search, Library and Account show a flat grey with no rim, still pulsing (and still with Reduce Motion on).
- AC-2 The Facts panel on a movie and a show page is flat grey with no rim or gradient, same layout.
- AC-3 A `Notice` (for example a failed write on a title page) and, on iOS 16, a `StatePanel` are flat grey at `radius-panel`.
- AC-4 Account on iOS and Android, the sign in form, and season rows use the same grey as Facts.
- AC-5 Episode rows, pills, toasts, the offline banner, poster badges and the title header look unchanged.
- AC-6 Text on the new fill keeps 4.5:1 (`tokens-contrast.test.ts`).

## Automated checks

- `pnpm typecheck`, `pnpm lint`, `pnpm test` (core contrast and token freshness, design-tokens boundary, mobile `skeleton`, new `grouped-surface`, `account-screens`, title screen tests).
- No `pnpm build` needed beyond the regenerated CSS; run it anyway since `tokens.generated.css` changes.
- No `test:db` (no database change).

## Manual test steps

1. `pnpm dev` with `--clear` (Metro caches stale styles), open the iOS simulator.
2. Home: pull to refresh or cold start; the poster skeletons are flat grey with no rim and pulse.
3. Open a movie: while it loads the hero skeleton is flat; scroll to Facts, the panel is flat grey matching Account's sections.
4. Open a show: Facts flat; season rows the same grey.
5. Account tab: compare its section grey with Facts (same grey); sign out and sign in, the form cards match.
6. Settings → Accessibility → Reduce Motion on: skeletons stop pulsing, still flat.
7. Trigger a Notice (airplane mode, then mark a movie watched): flat panel, error text and icon readable.
8. Check unchanged glass: episode rows, score pill, toast, offline banner, poster badges.
9. Repeat 2 to 5 on the Android emulator.
