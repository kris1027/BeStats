# Mobile native controls: review fixes (PR #123)

## Goal

Fix the 6 standards findings and the 7 judgement calls from the two-axis
review of `feat/mobile-native-segmented-switch` against `main`. Then commit
on the same branch and push, which updates PR #123. The spec-axis findings
(Decision 6 placement sign-off, the Buttons native profile, the VoiceOver
pass) are out of scope here.

## Inspected code

- `apps/mobile/src/components/native/`: `score-sheet.tsx`, `score-sheet.android.tsx`, `score-sheet-props.ts`,
  `segments.tsx`, `segments.android.tsx`, `segment-options.ts`, `filters-sheet.tsx`, `filters-sheet.android.tsx`,
  `filters-model.ts`, `about-form.tsx`, `account-form.tsx`, `account-form.android.tsx`, `account-form-model.ts`,
  `glass-button.tsx`, `glass-button.android.tsx`, `glass-button-props.ts`, `system-glass.ts`, `liquid-surface.tsx`
- `apps/mobile/src/components/filters-sheet.tsx`, `components/glass-button.tsx`, `screens/library-screen.tsx`, `screens/account-screen.tsx`
- `apps/mobile/src/theme/ui-boundary.test.ts`, `apps/mobile/AGENTS.md` (Styling: Dynamic Type; `src/lib`: adjust during render, never in an effect)
- `@expo/ui` `font()` typings: `textStyle` scales with Dynamic Type, while `size` alone is fixed.

## Skills used

`expo-design-system` and `vercel-react-native-skills` (conventions only). No schema or Supabase work.

## Decisions and assumptions

### Standards

1. **Dynamic Type.** Replace every fixed `font({ size })` on text with the matching SwiftUI text style, keeping the weight.
   - `score-sheet.tsx`:
     - "Your score" goes from 22 bold to `title2`.
     - The score digits go from 17 semibold to `headline`, with `dynamicTypeSize({ max: "accessibility1" })` on the grid. These are fixed-height buttons, the same cap `GlassButton` uses.
   - `filters-sheet.tsx` heading: 22 bold to `title2`.
   - `about-form.tsx` "BeStats": 28 bold to `title`.
   - `account-form.tsx`:
     - The signed-out title: 20 bold to `title3`.
     - The name: 17 bold to `headline`, bold.
2. **44pt Done.** Add `controlSize("large")` to the Done buttons in `score-sheet.tsx` and `filters-sheet.tsx`, and to the filters sheet's Back button, which has the same gap.
3. **Two version bumps.** See the question under "Version" below.
4. **Stale comments.**
   - `segment-options.ts` says the page segments are at the default size; it will say `large` (48pt), as `apps/mobile/AGENTS.md` already does.
   - The JSDoc on `PageSegments` in `library-screen.tsx` gets the same fix.
5. **Android segment group name.** `segments.android.tsx` takes `label` and sets `semantics({ contentDescription: label })` on the row.
6. **Android Clear rating name.**
   - Add `clearRatingLabel(title)` to `score-sheet-props.ts`, beside `scoreLabel`.
   - Both platforms use it: iOS through `accessibilityLabel`, Android through `semantics`.

### Judgement calls

7. **Platform filter state.**
   - The platform filter text moves into `components/filters-sheet.tsx`, which already owns `view`. `FiltersModel.platforms` gains `filter` and `onFilter`.
   - Both native views lose their own `useState` and effect.
8. **Effect reset (pairs with 7).** `components/filters-sheet.tsx` drops its `useEffect`:
   - When `visible` turns false, the view and the filter reset during render, using the stored previous value, the pattern Search uses.
   - Open platforms and Back also clear the filter.
9. **Shared copy.**
   - New `native/sheet-copy.ts` holds the words both platforms repeat: Your score, Done, Back to filters, Filters, Platforms, Clear filters, Sign out, Username.
   - The account forms import `SIGN_IN_ACTION_LABEL` and `ACCOUNT_COPY.createAccount` from core directly, and `AccountFormModel` loses `signInLabel` and `createLabel`. Copy is then imported in one way, and the model carries only state.
10. **One glass check.** `useLiquidGlass()` becomes `systemGlass() && !reduced`. Only `system-glass.ts` reads the availability APIs.
11. **Icon helper.** New `native/decorative-icon.tsx` holds the hidden, non-interactive RN wrapper. Each platform keeps only its own `RNHostView` around it, since the two `RNHostView`s come from different packages. Android gains `pointerEvents="none"`, as iOS has.
12. **Middle Man, and the name (pairs with 13).** Delete `components/glass-button.tsx`. Callers import the button from `components/native/` directly; the boundary test limits only `@expo/ui` imports, and screens already import `native/` forms.
13. **Name.** Rename `GlassButton` and `NativeGlassButton` to `PlatformButton`.
    - Files: `native/platform-button.tsx`, `.android.tsx` and `platform-button-props.ts`. The test moves to `native/platform-button.test.tsx`.
    - All 26 importing files are updated.
    - `GlassPill` keeps its name (it really is glass).
    - `apps/mobile/AGENTS.md` mentions are updated.

### Version

Two bumps (0.0.101 and 0.0.102) are already on the branch and pushed. The rule wants the PR's last commit to be the bump. The approach depends on your answer:

- (a) A normal `pnpm version:bump` to 0.0.103.
- (b) A last commit that sets 0.0.101, so the PR raises the version once.
- (c) A rebase that drops the 0.0.101 commit, followed by a force push.

## Expected files

- Edited: the native files listed above, plus `components/filters-sheet.tsx`, `screens/library-screen.tsx`, `screens/account-screen.tsx`, the 26 `GlassButton` importers and `apps/mobile/AGENTS.md`.
- New: `native/sheet-copy.ts`, `native/decorative-icon.tsx`, `native/platform-button*`.
- Deleted: `components/glass-button.tsx`, `native/glass-button*`.
- Moved: `components/glass-button.test.tsx` goes to `native/platform-button.test.tsx`.

## Requirements

- No visible change except headings and score digits that now scale with Dynamic Type, and larger Done and Back buttons.
- Every existing behaviour stays the same:
  - the score range and the release gate;
  - Clear rating only when a score exists;
  - the filter caps, Clear filters, and the platforms view resetting when the sheet closes;
  - signed-out Account.

## Security considerations

None. This is UI only; no data, auth or network paths change.

## Acceptance criteria

- No `font({ size: ... })` remains on text in `components/native/`.
- `GlassButton` is not referenced anywhere in `apps/mobile/src`.
- Neither native filters file uses `useState` or `useEffect` for the filter, and `components/filters-sheet.tsx` uses no `useEffect`.
- The Android segments and the Android Clear rating carry spoken names.
- Only `system-glass.ts` calls `isLiquidGlassAvailable`.

## Automated checks

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`, including the mobile Jest suite with the moved `platform-button.test.tsx` and `filters-platforms.test.tsx` (which gets a filter-reset case).

`pnpm build` is not needed, since the web is unchanged.

## Manual test steps (iOS simulator)

1. Settings → Accessibility → Larger Text → the largest accessibility size. Open a movie's score sheet: "Your score" and the digits grow (capped), and Done is a large button. Pick 7, then Clear rating.
2. Search → Games → Filters: the heading grows; open Platforms, type "pla", then Back. Reopen Platforms: the field is empty. Close the sheet on the Platforms view, then reopen it: it opens on Filters.
3. Account, signed in and signed out: the headings scale; Sign in and Create an account still work.
4. About: "BeStats" scales.
5. Every button (title actions, Library, Account) looks and behaves as before.
6. Turn on Reduce Transparency: toasts and pills fall back to plates.
