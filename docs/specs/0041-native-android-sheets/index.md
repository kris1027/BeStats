# 0041. Native Android sheets

**Date**: 2026-12-08
**Status**: Accepted

Scope feature: [M8. Native Android sheets](../../scope/scope.md) · Beta tier

## Summary

Android's score sheet and filters sheet are already native: since 2026-11-29 both draw Material 3's modal bottom sheet (`ModalBottomSheet` from `@expo/ui/jetpack-compose`), the same way iOS draws SwiftUI's sheet. Scope M8 was written two days later and still described React Native's `Modal`, so its premise was stale. This spec records the shipped decision and turns M8 into a check on a real Android emulator, which nobody has run yet: once the sheets open, drag, close, save and read well with TalkBack (Android's screen reader), M8 is done. No rewrite is planned; only small fixes where the check fails, and one is likely already (TalkBack does not say which score is picked on Android).

## Requirements

**User stories**:
- As an Android user, I want the score and filters sheets to look and move like the rest of my phone, so that the app feels native and not like a web page.
- As a TalkBack user, I want every control in both sheets to say what it is and whether it is selected, so that I can score a title and filter a search without sight.
- As the owner, I want M8 closed on evidence from a real Android run, so that the scope tells the truth.

**Acceptance criteria** (from M8's Done when):
- **AC-1**: No file in `apps/mobile/src/` imports `Modal` from `react-native`: `grep -rnw "Modal" apps/mobile/src` prints nothing (a whole word match, so it also catches an import split over several lines, while `ModalBottomSheet` and the router's `fullScreenModal` do not match).
- **AC-2**: On an Android emulator the score sheet opens from every entry: a movie's score button (watched movies only, since the sheet mounts only when `watched`), marking a movie watched (it opens on its own), a game's score button, setting a game to Finished (opens on its own when `opensScoreSheet` says so), and an episode row's Rate button on the season screen. Each time it opens fully expanded (dragging up finds no half height stop), with a drag handle, above the tab bar and status bar, in `color-popover` tokens.
- **AC-3**: The score sheet closes five ways: Done, a drag down, a tap on the dimmed area outside it, and the system back gesture (these four save nothing), plus picking a score or Clear rating, which save and close the sheet themselves.
- **AC-4**: A picked score saves: the page shows it in the personal cyan (`color-score-personal`) and the next open shows it as the filled button; Clear rating removes it. On the season screen, an upcoming episode's sheet shows the gate line with the score buttons disabled, and Clear rating stays usable when a stored score exists (the gate line cannot show on a movie or game, since neither can be watched or scored before release). With the emulator in airplane mode, a pick shows the error toast and the page keeps the old score: never a false success (AGENTS.md section 11).
- **AC-5**: The filters sheet opens from Search's Filters toolbar button (which shows and is read by TalkBack on Android), fully expanded with a drag handle, and closes by Done, drag, outside tap and system back. Genre, year and rating chips change the search and the `Filters (n)` count; the sheet's own Clear filters button resets them and disables itself.
- **AC-6**: In a games search, the Platforms row opens the platforms view inside the same sheet. The back button and the system back gesture both return to the filters view (system back closing the whole sheet is a fail). The name search narrows the list, and the open keyboard does not cover the list. At `IGDB_MAX_FILTER_IDS` (20) picks the remaining checkboxes disable and the cap hint shows. The choice carries back to the search. Reopening Filters lands on the filters view with an empty platform search.
- **AC-7**: With TalkBack on: each score button reads its label (for example "Score The Matrix 8") and the picked one is announced as selected, as iOS does with `isSelected`; Clear rating, Done, every chip with its selected state, the Platforms row and the back button ("Back to filters", without also reading the `‹` glyph) are announced; each platform checkbox reads its platform name and checked state as one item (a bare "checkbox, not checked" is a fail); swiping past the last item never leaves the open sheet.
- **AC-8**: Behaviour matches iOS for the same steps: the same words, caps, states and saved results. Only the control types may differ (Material chips for Year and Rating where iOS uses menu pickers, checkboxes where iOS uses toggles).

## Decision

**Chosen option**: Material 3 `ModalBottomSheet` from `@expo/ui/jetpack-compose`.

Android draws both sheets with Compose's modal bottom sheet, fully expanded (`skipPartiallyExpanded`), with a drag handle, in `color-popover` tokens, mounted inside a zero size `Host` only while visible; the rules stay in shared, platform free props and model files so both platforms behave the same.

**Implementation skills**: `expo-router` (`expo/skills`, `.agents/skills/expo-router/`) for sheets and modals · `react-native-testing` (`.agents/skills/react-native-testing/`) for the Jest stand ins.

## Feature design

**Data model sketch**: none. The sheets read and write existing state through existing calls (the movie, episode and game rating mutations, Search's URL params); no table or column changes.

**API surface**: no new endpoint. The score sheet's picks go through the existing tracking mutations in `features/tracking/`; the platforms view reads `/api/v1/platforms` through `fetchPlatforms` in `features/catalog/catalog.ts`.

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Open score sheet | Current score, title, gate note | `ScoreSheetProps` (`rating`, `title`, `unavailableNote`) from the movie, game or season screen |
| Score button label | "Score {title} {n}" | `scoreLabel` in `score-sheet-props.ts` |
| Clear rating | Button text and spoken label | `CLEAR_RATING_LABEL` from `@bestats/core/tracking/messages`, `clearRatingLabel` |
| Pick or clear a score | Saved score | the screen's `onPick` / `onClear` (existing tracking mutations) |
| Open filters | Genres, years, ratings, platforms, counts, notes | `FiltersModel` built in `features/search/filters-sheet.tsx` |
| Platforms view | Rows, checked, disabled, cap hint | `platformRows` in `filters-platform-rows.ts`, `pickerCapHint` from `@bestats/core/search/messages` |
| Sheet words | Your score, Done, Filters, Platforms, Back to filters | `NATIVE_COPY` in `ui/native/native-copy.ts` |
| Sheet colours | Popover, personal cyan, secondary | `tokenColor` over `packages/core/src/tokens.ts` |

**Key invariants**:
- Rules live in the shared props and model files; a `.android.tsx` file only draws.
- No colour literal in a sheet (`design-tokens-boundary.test.ts`).
- A personal score stays visibly distinct from community ratings (AGENTS.md section 9): the picked score uses `color-score-personal`.

**Security model**: unchanged. Scoring needs a session and goes through `/api/v1` with the bearer token; the filters are public.

**Setup and test data**: the dev client on an Android emulator (opened through the T3 device tools), `adb reverse` for ports 8081, 3000 and 54321, the server on `pnpm dev:docker`, signed in with a real email account (seed `.test` emails cannot sign in on a phone). The account needs a released movie it has watched, a released unwatched movie, a released game, and a show season with at least one aired and one upcoming episode. The iOS simulator runs the same steps in the same session for AC-8.

**Critical test scenarios** (each maps to an acceptance criterion):
- Happy path: mark the unwatched movie watched, the sheet opens on its own; score 8 (the sheet closes); reopen from the score button, 8 is filled; Clear rating. Verifies **AC-2**, **AC-3**, **AC-4**.
- Every close path: Done, drag down, outside tap, system back each leave the score as it was. Verifies **AC-3**.
- Game: set the game to Finished, the sheet opens on its own; score it. Verifies **AC-2**, **AC-4**.
- Gate: on the season screen, Rate the upcoming episode; the gate line shows, the scores are disabled. Verifies **AC-4**.
- Failure case: airplane mode on, pick a score; the error toast shows and the page keeps the old score. Verifies **AC-4**.
- Filters: Search, Games, open Filters, pick a genre, year and rating, open Platforms, type "switch", tick until 20 are picked, press system back (lands on filters), Done; the results and `Filters (n)` follow; reopen, the filters view with an empty search. Verifies **AC-5**, **AC-6**.
- TalkBack: walk both sheets by swipe and hear each name and state from AC-7, including the picked score as selected and each platform checkbox with its name. Verifies **AC-7**.
- Parity: run the same steps on the iOS simulator and compare against AC-8. Verifies **AC-8**.
- Static: the AC-1 `grep` prints nothing. Verifies **AC-1**.

## Build plan

No rewrite: the sheets shipped in `82a8e4e9` and `0007fb2b`. The plan is a verification run in the project's Beta workflow, with small fixes only where it fails, each on a `feat/native-android-sheets` branch with a Jest test for the failure (the `@expo/ui` stand ins in `jest.setup.ts` gain the semantics a fix adds).

1. Run the AC-1 `grep`, satisfies **AC-1**
2. Set up the emulator, server and account as in *Setup and test data*, satisfies **AC-2** to **AC-8**
3. Run the score sheet scenarios (every entry, every close path, game, gate on the season screen, airplane mode save), satisfies **AC-2**, **AC-3**, **AC-4**
4. Run the filters and platforms scenarios, including system back in the platforms view, the 20 pick cap, the keyboard and the reopen reset, satisfies **AC-5**, **AC-6**
5. Run TalkBack over both sheets, satisfies **AC-7**
6. Repeat the steps on the iOS simulator and compare, satisfies **AC-8**
7. Fix each failure, smallest change in the `.android.tsx` file or the shared model. Expected fixes, applied only if the check confirms them: a selected semantic on the picked score button in `score-sheet.android.tsx`; system back in the platforms view routed to `model.onBack` instead of closing (the sheet's `onDismissRequest` is `model.onClose` today); a spoken name on each platform `Checkbox` (or the row merged into one item) in `filters-sheet.android.tsx`. Then run the failed scenarios again, satisfies **AC-4** to **AC-7** as needed
8. With every AC passing, mark M8 done, satisfies **AC-1** to **AC-8**

## Consequences

**Positive**:
- Both platforms use the system sheet, with its gestures, scrim and screen reader behaviour.
- M8 closes on device evidence rather than a rewrite.

**Negative / tradeoffs**:
- The Android sheets have only Jest stand in coverage until the emulator run; a Compose behaviour the stand ins do not model (system back in the platforms view, checkbox labels in TalkBack) can still be wrong.
- Each sheet needs its own `Host` sized zero, a workaround that depends on how `@expo/ui` 58 mounts Compose dialogs; an `@expo/ui` upgrade should recheck it.

**Neutral**:
- Nothing to migrate; no dependency, env var or native rebuild.

## Follow-up

- [ ] Out of scope here, unless M8 wants them: rotation and the largest font size in the sheets.
- [ ] Optional guard: add a line to `ui/theme/ui-boundary.test.ts` that fails on a React Native `Modal` import, so AC-1 stays true.
- [ ] Optional polish: the platforms view's back button draws the text glyph `‹`; an icon from `@/ui/icons` would match Material better.

## Verify notes

What the emulator run settled differently from the acceptance criteria' first wording (verify.md has the dated steps):

- **AC-5, outside tap**: the filters view fills the screen, so it has no outside to tap; the owner accepted Done, drag and system back for it on 2026-12-09.
- **AC-5 and AC-8, the Filters words**: Android's toolbar drops a button without an image, so Filters is Material's `filter_list` icon with the count in a badge, read by TalkBack as "Filters, 2", where iOS shows the words "Filters (2)"; accepted in verify.md as a control type difference.
- **AC-6, the platforms view**: Compose sends one `onDismissRequest` for system back, a drag down and a tap outside, so in the platforms view all three step back to the filters view (on iOS a drag closes the whole sheet). Routing them all to back is what makes system back pass AC-6. The new view gets a fresh sheet (`key={model.view}`), since Compose has already hidden the old one, so it plays the open animation again.
- **AC-4, the gate**: `selectable` has no enabled switch, so a locked sheet leaves it off the score buttons; otherwise its handler would score an unaired episode past the disabled button.

Decision history (context, options, rationale): [rationale.md](rationale.md). Verify steps: [verify.md](verify.md).
