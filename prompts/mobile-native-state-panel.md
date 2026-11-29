# Mobile: the state panel as the platform's own

## Goal

Draw every empty, error and signed-out state (`StatePanel`, `SignedOutState`) as the platform's own view, replacing the app's `GlassPlate` card.

- On iOS 17 and later: Apple's `ContentUnavailableView`, with a system symbol, title, description and a native button. There is no card, so the page background shows through.
- On Android: a Material card with the same words and button.

The owner chose this on 2026-11-29, after seeing Library's "Couldn't load your list" panel. It ships on the open branch `feat/mobile-native-segmented-switch` (PR #123), which still raises the version only once.

## Inspected code

- `apps/mobile/src/components/centered-state.tsx`:
  - `StatePanel` sets the tone icon and the way out (the action, Go back or Go to Home), and marks an error with `accessibilityRole="alert"`.
  - `SignedOutState` wraps `StatePanel`.
- 15 call sites across Search, Library, catalog lists, title, season, Account, Change password and Delete account. None of them change.
- `@expo/ui/swift-ui`'s `ContentUnavailableView` (`title`, `systemImage`, `description`, `actions`) needs iOS 17. The app's deployment target is 16.4 (`ios/Podfile`).
- `components/native/` patterns: a props file, an iOS file, an `.android.tsx` twin, and `buttonLook`/`systemGlass`. The `jest.setup.ts` stand-ins for `@expo/ui`.
- Tests that read panel text and roles: `catalog-screens`, `library-screen`, `title-screens`, `account-screens`.

## Skills used

`expo-design-system`, `vercel-react-native-skills`.

## Decisions and assumptions

### Rules and drawing

1. **Rules stay in `centered-state.tsx`.** `StatePanel` still works out the tone and the way out (an error is never a dead end), then hands a `StatePanelView` its props: tone, title, description and action.
2. **iOS drawing** (`native/state-panel.tsx`): `ContentUnavailableView` inside a `Host` that matches its content's height at full width.
   - **Symbols:** `tray` for empty, `exclamationmark.triangle` for error, `person.crop.circle` for signed out. These are the SF Symbol twins of today's Lucide icons.
   - **Button:** the action is a SwiftUI `Button` drawn the way `PlatformButton` draws one: `buttonLook(true)` tinted `color-secondary`, `controlSize("large")` for 44pt, labels capped at `accessibility1`.
   - **Text:** the system styles, which scale with Dynamic Type.
3. **iOS 16 fallback.** Before iOS 17 there is no `ContentUnavailableView`, so today's `GlassPlate` panel stays in `centered-state.tsx` as the fallback, and the layout never breaks. The check is a small `contentUnavailableAvailable()` in `system-glass.ts`, the module that already holds the platform checks.
4. **Android drawing** (`native/state-panel.android.tsx`):
   - A Material `Card` in `color-card` with the tone's Lucide icon (React Native inside `RNHostView`).
   - The title as `titleMedium`, the description in `color-text-secondary`, and a filled `Button` in `color-secondary`.
   - Material keeps touch targets at least 48dp.

### Behaviour kept

5. **Alert announcement.** An error panel stays wrapped in a React Native `View` with `accessibilityRole="alert"`, as the plate was, so a failed read is never silent (AGENTS.md section 11).
6. **Unchanged:** the outer `px-4 py-6` spacing, every call site, and the words (all from core or the callers).

### Tests

7. **Test stand-in.** `jest.setup.ts` gains a `ContentUnavailableView` stand-in that draws the title, description and actions as plain views, so the existing text and role queries keep working.
8. **Platform choice in tests.** `systemGlass` is already false in Jest, but `contentUnavailableAvailable()` should be true there, so the screen tests exercise the native path. Its version check reads `Platform.Version`, which is mocked to 17 or later in Jest; this needs confirming.

### Version

9. **One bump for the PR.** The PR still raises the version once, to 0.0.101. The new commits go before the release commit, which is then recreated with a rebase and a force push with lease, as recorded in memory.

## Expected files

- New:
  - `apps/mobile/src/components/native/state-panel-props.ts`
  - `apps/mobile/src/components/native/state-panel.tsx`
  - `apps/mobile/src/components/native/state-panel.android.tsx`
- Edited:
  - `components/centered-state.tsx`
  - `native/system-glass.ts`
  - `jest.setup.ts`
  - `apps/mobile/AGENTS.md`
  - possibly one screen test, if a query depended on the plate's markup

## Requirements

- Every view keeps its empty, error and signed-out states, one way out on errors, a 44pt button, Dynamic Type, and a screen reader name and alert role (AGENTS.md section 3).
- No colour literals: only tokens through `tokenColor`.

## Security considerations

None. This is UI only; no data, auth or network paths change.

## Acceptance criteria

- **iOS 17 and later:** Library's list error shows the system's triangle symbol, "Couldn't load your list", the line and a native Retry button, with no card behind them. Retry refetches.
- **Signed-out Library and Account change-password:** each shows the person symbol and a native Sign in button that opens the sign-in modal.
- **Empty states** (Search with no results, an empty Library page): the tray symbol and their action.
- **Error without its own action:** an error with no action shows Go back, or Go to Home when opened by a deep link.
- **iOS 16:** the old glass panel is drawn.

## Automated checks

`pnpm typecheck`, `pnpm lint` and `pnpm test` (mobile Jest, including the existing screen tests that read panel text and roles). `pnpm build` is not needed; the web is unchanged.

## Manual test steps (iOS simulator, iPhone 18 Pro, Metro running)

1. Library → Games with the local API down: the native "Couldn't load your list" view and Retry.
2. Sign out, then Library: the person symbol, "You're not signed in" and Sign in, which opens the modal.
3. Search for "zzzzqqq": the empty state's tray symbol and Clear filters, when filters are set.
4. Larger Text at the largest size: the text grows and the button stays usable.
5. VoiceOver on the error: it is announced.
