# Native Android sheets (scope M8, spec 0041)

## Goal

Prove the shipped Android score sheet and filters sheet on a real Android emulator, against spec 0041's AC-1 to AC-8, and fix only what the run shows is wrong. No rewrite: both sheets already draw Material 3's `ModalBottomSheet` from `@expo/ui/jetpack-compose` (commits `82a8e4e9` and `0007fb2b`).

## Inspected code

- `apps/mobile/src/features/titles/native/score-sheet.android.tsx`, its iOS twin `score-sheet.tsx`, and `score-sheet-props.ts`.
- `apps/mobile/src/features/search/native/filters-sheet.android.tsx`, its iOS twin, `filters-model.ts`, `filters-platform-rows.ts`.
- `apps/mobile/jest.setup.ts` (the `@expo/ui` stand ins), `filters-sheet.test.tsx`, `filters-platforms.test.tsx`.
- The installed `@expo/ui` 58.0.30 types: `ModalBottomSheet` takes `properties.shouldDismissOnBackPress`; the Compose modifiers include `selectable(selected, handler, role)` and `toggleable(value, handler, { role, enabled })`, while `semantics` only takes `contentDescription`.
- Machine: the Android SDK, an AVD (`Medium_Phone_API_37.0`) and a generated `apps/mobile/android/` now exist, so the run the original plan reported as blocked can happen.

## Skills used

`develop` (this run), `expo-router` and `react-native-testing` (named by spec 0041), the T3 device tools for the emulator.

## Decisions and assumptions

1. The run comes first; a fix lands only for a failure the run shows. The spec names three likely ones, and the code reading backs all three:
   - **Picked score not announced as selected** (AC-7): the Android grid sets only `contentDescription`. Likely fix: add `selectable(rating === value, () => onPick(value))` semantics, or the closest modifier that makes TalkBack say "selected" without changing the tap.
   - **System back in the platforms view closes the whole sheet** (AC-6): `onDismissRequest` is `model.onClose` in both views. Likely fix: in the platforms view, pass `properties={{ shouldDismissOnBackPress: false }}` plus a back handler routed to `model.onBack`, picked after seeing how Compose behaves on the emulator.
   - **Bare "checkbox, not checked"** (AC-7): the platform `Checkbox` has no name. Likely fix: make the whole `ListItem` row `toggleable(row.checked, onToggle, { role: "checkbox", enabled: !row.disabled })` and leave the `Checkbox` without its own handler, so TalkBack reads the name and state as one item and the row is a bigger touch target.
2. Each confirmed fix gets a Jest test, with the stand ins in `jest.setup.ts` taught the semantics the fix adds.
3. The account: signed in with a real email account (seed `.test` emails cannot sign in on a phone). You may need to sign in on the emulator yourself; I will ask when I get there.
4. Out of scope (spec follow ups): rotation, the largest font size, the `‹` glyph icon, a `Modal` guard in `ui-boundary.test.ts`.

## Expected files

Only if fixes are confirmed: `score-sheet.android.tsx`, `filters-sheet.android.tsx`, `jest.setup.ts`, a test beside each changed file. Plus the scope M8 sub boxes and the spec's build plan ticks.

### Added during the build

The emulator run showed these, beyond the three expected fixes; each is on the branch with a test:

- `search-screen.tsx`, `assets/icons/filter_list.xml`: Android's toolbar drops a text only button, so Filters showed nothing on Android (AC-5); it is now an icon with a count badge (`catalog-screens.test.tsx`).
- `assets/icons/arrow_back.xml`: TalkBack read the `‹` glyph beside "Back to filters" (AC-7), so decision 4's out of scope glyph became an icon.
- `assets/icons/chevron_right.xml` on the Platforms row and dimmed names past the cap: iOS parity (AC-7, AC-8).
- `ui/icons/material-icons.ts`: the three drawables reach screens through `@/ui/icons`, as apps/mobile/AGENTS.md, Styling, asks.

## Requirements

Spec 0041, AC-1 to AC-8.

## Security considerations

None new. Scoring still goes through `/api/v1` with the bearer token; no data, endpoint or secret changes.

## Acceptance criteria

Spec 0041 AC-1 to AC-8, each recorded as pass or fail with what was seen.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (with the new targeted tests). No `pnpm build` (no server change), no `pnpm test:db`.

## Manual test steps

1. Start the local stack (`orb start`, `pnpm exec supabase start`), then `pnpm dev:docker`.
2. Boot the emulator through the device tools, `adb reverse` ports 8081, 3000 and 54321, build and install the dev client (`npx expo run:android`), sign in.
3. Score sheet: mark an unwatched released movie watched (the sheet opens), pick 8 (it closes, cyan 8 on the page), reopen (8 filled), Clear rating. Close by Done, drag, outside tap, system back: nothing saves. Game: set Finished, the sheet opens, score it. Season: Rate an upcoming episode, the gate line shows and the scores are disabled. Airplane mode: a pick shows the error toast and keeps the old score.
4. Filters: Search, Games, Filters; pick a genre, year and rating; Platforms, type "switch", tick up to 20 (the rest disable, the cap hint shows); system back lands on filters; Done; results and `Filters (n)` follow; reopen lands on filters with an empty search; the keyboard does not cover the list.
5. TalkBack on: walk both sheets and hear every name and state AC-7 lists.
6. Repeat 3 and 4 on the iOS simulator and compare (AC-8).
