# Route error boundaries (scope M10)

## Goal

When a screen crashes while it renders, you see the app's own error panel with a Retry button inside that screen, and the rest of the app keeps working: the header with its back button, the tab bar and the other tabs stay. Today there is no boundary at all, so one render error takes the whole app down to Expo Router's red default (or a blank screen in a release build).

Done when (scope M10): every route group has an error boundary with the app's error state and a retry; a thrown render error in a test shows it; no private data appears in the error text.

## Inspected code

- `apps/mobile/src/app/`: the root stack `_layout.tsx` (tabs plus four auth modals), `(tabs)/_layout.tsx` (NativeTabs), `(tabs)/(index,search,library,account)/_layout.tsx` (the shared tab stack, already exporting `unstable_settings` for its anchors), and 15 leaf routes. No route exports `ErrorBoundary` today.
- `apps/mobile/src/ui/centered-state.tsx`: `StatePanel` (tone `error` gives the alert role, the warning icon and the native view on each platform) and the shared `"Retry"` label the screens use.
- The installed `expo-router` 58.0.32 (`build/useScreens.js`, `build/views/Try.d.ts`): a layout's `unstable_settings.screenErrorBoundary` wraps **every screen** under it in its own boundary, and nested layouts inherit it unless they set their own. The order is: a route's own `ErrorBoundary` export, then a navigator's `unstable_screenErrorBoundary` prop, then `screenErrorBoundary`. The boundary gets `{ error, retry }`; `retry` clears the error and renders the screen again.
- `apps/mobile/src/lib/session-notice.test.tsx`: the pattern for a test that mounts the real root layout with `renderRouter`.

## Skills used

`develop` (this run), `expo-router` and `react-native-testing` (apps/mobile/AGENTS.md, Agent skills). Expo Router's error handling docs, read through Context7 and checked against the installed source.

## Decisions and assumptions

1. **One setting, not 15 exports.** The root `_layout.tsx` sets `unstable_settings = { screenErrorBoundary: RouteErrorState }`. Both nested layouts inherit it (the tab stack's own `unstable_settings` only names anchors, so it does not override it), so every screen in every route group, now and in the future, gets its own boundary. A per screen boundary sits inside the navigator, so a crash replaces only that screen's content, never the header, the tab bar or another tab's stack. The alternative, `export function ErrorBoundary` in each of the 15 leaf routes, is easy to forget on a new route; it stays the fallback if a future Expo Router drops the setting (it is marked `unstable_`, so I note it in the JSDoc and in apps/mobile/AGENTS.md via `/sync`).
2. **The panel.** A new `ui/route-error.tsx` exports `RouteErrorState({ retry })`: `StatePanel` with tone `error`, the title "Something went wrong", the line "This screen couldn't be shown. Try again." and the shared `Retry` label calling `retry`. It sits in a `ScrollView` with `contentInsetAdjustmentBehavior="automatic"`, so on a large title screen (Account) it never hides under the header (apps/mobile/AGENTS.md, Styling). It never reads `error.message`, so no private data, server text or stack can reach the screen (scope M10, root AGENTS.md section 11).
3. **The way out.** Retry is the panel's action. The screen's own header back button (pushed screens), the swipe down (modals) and the tab bar (tab roots) stay, because the boundary is inside the navigator, so a crash that repeats is never a dead end.
4. **No logging added.** React already logs the error in development; a release build logs nothing extra, so no error text reaches a log (root AGENTS.md section 11). Crash reporting is not part of this scope.
5. **No root layout boundary.** A crash in a layout itself (the providers, the tab bar) is out of scope: a root `ErrorBoundary` would render outside the token and theme providers and could not draw the app's panel. The scope asks for route groups, which the screen boundaries cover.
6. **Copy lives in `ui/route-error.tsx`**, beside `GO_BACK_LABEL` style constants: the title and line are app only, the web has no counterpart, so they do not go in core's message files. Retry is core's `RETRY_ACTION_LABEL` (`tracking/messages.ts`), the one Retry label: the review on 2026-12-11 found a local copy, so the panel and the six feature files that hard coded `"Retry"` now import it (apps/mobile/AGENTS.md, BeStats rules: copy comes from core's message files).

## Expected files

- `apps/mobile/src/ui/route-error.tsx` (new): `RouteErrorState` and its copy constants.
- `apps/mobile/src/ui/route-error.test.tsx` (new): the tests below.
- `apps/mobile/src/app/_layout.tsx`: `export const unstable_settings = { screenErrorBoundary: RouteErrorState }`.
- `docs/scope/scope.md`: M10 status and its Build it box.
- `apps/mobile/AGENTS.md`: the screen error boundary convention and its test note (decision 1, through `/sync`).
- Review fixes (2026-12-11): `packages/core/src/tracking/messages.ts` (`RETRY_ACTION_LABEL` named the one Retry label), the six feature files that hard coded `"Retry"` (`library-header.tsx`, `library-screen.tsx`, `library-states.tsx`, `title-states.tsx`, `tracking-gate.tsx`, `account-screen.tsx`), and `apps/mobile/jest.setup.ts` (the SwiftUI button stand in exposes `controlSize`, so a test can check the 44pt size).

## Requirements

- R1. A render error in any screen under the root stack, the tabs or a tab stack shows `RouteErrorState` in place of that screen only.
- R2. The panel shows the fixed title and line and a Retry button; it never shows the error's message.
- R3. Retry renders the screen again; a screen that no longer throws shows its content.
- R4. The panel is announced as an alert and its button is at least 44pt (both come from `StatePanel` and `PlatformButton`).

## Security considerations

The thrown error can carry anything (an API reason, a URL with an ID, a user's email from a bad parse). The panel never renders it, and nothing new logs it. No new data flow, no network call, no storage.

## Acceptance criteria

- AC-1: a screen that throws while rendering shows "Something went wrong" and Retry, inside the app's navigation (R1).
- AC-2: the thrown error's message is not on the screen (R2).
- AC-3: pressing Retry after the cause is gone shows the screen's content (R3).
- AC-4: a screen inside the tab stack gets the boundary through inheritance, with no export of its own (R1).

## Automated checks

- `src/ui/route-error.test.tsx`, through the real root `_layout.tsx` with `renderRouter` (mocks as in `session-notice.test.tsx`):
  - a root route that throws once shows the panel, not the message; Retry shows its content (AC-1, AC-2, AC-3);
  - a route nested in a group under its own layout throws and shows the panel (AC-4), mounted under the real `(tabs)/_layout.tsx` and the real shared tab stack layout with its `unstable_settings`;
  - the panel's wrapper has the alert role and Retry keeps `controlSize("large")`, the 44pt size (R4).
- From the repo root: `pnpm typecheck`, `pnpm lint`, `pnpm test`. No `pnpm build` (no server change), no `pnpm test:db`.

## Manual test steps

1. Run `pnpm dev`, open the app in the iOS Simulator.
2. Temporarily add `throw new Error("secret@example.com")` at the top of `MovieScreen`'s render (do not commit it).
3. Open any movie from Home. Expect: the error panel with "Something went wrong" and Retry, the header back button and the tab bar still there, and no `secret@example.com` anywhere.
4. Tap back: Home works. Switch tabs: every tab works.
5. Remove the throw, save, open the movie again, tap Retry if the panel still shows: the movie page loads.
6. Repeat steps 2 to 5 with the throw in the Account screen (large title): the panel sits below the title, not under it.
7. Repeat once on the Android emulator (the Material card panel).
