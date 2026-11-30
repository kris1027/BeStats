# Mobile: native controls, part 3

## Goal

Replace the React Native pieces that are still custom with the platform's own (SwiftUI through `@expo/ui` on iOS, Jetpack Compose or the current view on Android): every form, the season screen's episode list, the show screen's season rows, the screenshot viewer, the "All watch options" link, Previous and Next season, and the skeletons on screens that are now SwiftUI.

The owner decided this in a grilling session on 2026-11-30. It ships on the open branch `feat/mobile-native-segmented-switch` (PR #123), after part 1 (`prompts/mobile-native-segmented-switch.md`), the review fixes and the state panel. The PR still raises the version only once.

## Inspected code

- PR #123: ten families are already native. The pieces still custom were listed from `apps/mobile/src/components`, `src/screens` and `src/app`.
- Forms: `components/form-field.tsx` (`FormField`, `FormAlert`, the eye toggle, the 56pt glass control). It is used in `app/sign-in.tsx`, `app/sign-up.tsx`, `app/forgot-password.tsx`, `app/reset-password/app.tsx`, `screens/change-password-screen.tsx` and `screens/delete-account-screen.tsx`. Each one sits in a `KeyboardAvoidingView` and `ScrollView` under `AuthIntro`.
- Season screen: `screens/season-screen.tsx` (`ScrollView`, `SeasonSkeleton`, `SwipeRow` for each episode, `ScoreSheet`, `SeasonNav` at the end, `useUndoToast`), `components/episode-row.tsx` (full-width still on a plate) and `components/swipe-row.tsx` (a full swipe toggles Watched, decision 10 of feature 29).
- Show screen: `screens/show-screen.tsx`, where each season row is a `Link asChild` `Pressable` on `bg-glass-plate` with a poster, name, meta and your season rating.
- `components/screenshot-row.tsx`: a React Native `Modal` holding a paging `FlatList` and a Close `PlatformButton`.
- `components/title-extras.tsx`: the "All watch options" `Pressable` with `openLink`.
- `components/season-nav.tsx`: two `PlatformButton`s that call `router.replace`.
- `components/skeleton.tsx`: the React Native placeholder shapes (AC-5: skeletons, not spinners).
- `components/native/`: the account form (`account-form*.tsx`, `AccountFormModel`), `grouped-rows*`, `card-menu.android.tsx`, `score-sheet*`, `sheet-copy.ts`, `system-glass.ts`, and `ui-boundary.test.ts`.
- `@expo/ui` 58 facts:
  - SwiftUI `Image` takes only `systemName`, so posters and stills go in `RNHostView` with `expo-image`.
  - `SwipeActions` is iOS only.
  - The modifiers include `redacted` and `refreshable`.
  - `ConfirmationDialog`, `SecureField`, `TextField`, `Toggle` and `ContextMenu` exist.
  - Compose has `TextField`, `AlertDialog`, `DropdownMenu` and `Card`.

## Skills used

`expo-router`, `expo-design-system`, `vercel-react-native-skills`, `react-native-testing`.

## Decisions and assumptions

### Scope and delivery

1. **Same branch, same PR.** The `chore(release): 0.0.101` commit is rebased out, `pnpm version:bump` runs again as the last commit, and the branch is pushed with `--force-with-lease`. The PR description gains these families.
2. **One commit per family**, each of which builds, in the order of the sections below.
3. **Share is out of scope**, because the website returns 403.

### Forms (A, F)

4. Sign in, sign up, forgot password, reset password, Change password and Delete account each become a whole SwiftUI `Form` screen, the way Account is now. `FormField`'s glass control, `KeyboardAvoidingView` and the `PageBackground` go away from these screens, because `Form` handles the keyboard itself.
5. On the auth screens, `AuthIntro` (the logo and line) stays as the first section's header, inside `RNHostView`.
6. A **"Show password" `Toggle`** row swaps `SecureField` for `TextField`, keeping the text and the focus. The eye icon goes away.
7. A field's **hint and error** go in its section footer. The error uses the destructive colour and the field's accessibility hint.
8. The **form-level error** (`FormAlert`) is the top section, with an alert symbol, and keeps `accessibilityRole="alert"` so a refused write is announced.
9. **Submit** is a full-width `.borderedProminent` button in the last section, disabled while pending. Secondary links (Forgot password, Create an account, Sign in instead, Send a new link) are plain buttons in a section of their own.
10. **Delete account:** the typed confirmation stays a field. Delete opens a destructive `ConfirmationDialog` ("Delete account" and "Cancel") before the write runs, and Android uses an `AlertDialog`.
11. **Android:** Material `TextField`s (password fields use the password visual transformation, driven by the same toggle) in a `Card`, with the same sections and words.
12. **The rules stay out of the views.** A `FormModel` for each screen (fields, errors, pending state, submit) lives beside the screen, as `AccountFormModel` does. Field labels and copy come from core, as today. Words repeated in the native views go in `sheet-copy.ts`.

### Season screen (B)

13. **iOS:** the whole season screen is one inset-grouped SwiftUI `List`.
    - **Header:** the poster, season rating, overview, Mark season watched and Clear, inside `RNHostView`.
    - **Episode rows:** native, with the still in `RNHostView` as a leading 16:9 thumbnail (the missing-image icon when there is none), then the number and title, a meta line (air date and runtime), and your score trailing in cyan. Each row keeps its whole-row accessibility label.
    - **Specials** (season 0) stay markable and ratable.
    - **Pull to refresh** is `.refreshable`.
14. **Swipe:** a trailing full swipe toggles Watched / Unwatch (`allowsFullSwipe`), and a leading swipe opens Rate (the `ScoreSheet`). Unaired episodes get no Watched action, which keeps today's eligibility.
15. **Long press:** a `ContextMenu` with Watched or Unwatch, Rate, and Clear rating (only when rated). Each item calls the same writes and Undo toasts as the buttons do today.
16. **Android:** keeps today's React Native list and `SwipeRow`, and adds Material's `DropdownMenu` on long press with the same three items, the way the card menu works.
17. `components/swipe-row.tsx` stays for Android only. `episode-row.tsx` keeps the Android row, and the iOS row moves to `native/episode-list.tsx`.

### Show screen's season rows (C)

18. The show screen stays a React Native scroll view. Its seasons become a SwiftUI `VStack` of row-styled `Button`s inside a `Host` sized to its contents. Each row has a poster thumbnail (in `RNHostView`, with the "S1" or "SP" plate when there is no poster), the name, the meta subtitle, your season rating trailing in cyan, and a chevron. A tap pushes the season route as it does today. Android draws Material `ListItem`s.

### Screenshot viewer (D)

19. A new route, `games/[id]/screenshots`, presented as a `fullScreenModal`, with `index` as a search param (validated as an integer within the list, falling back to 0). Its native header has a Done button and a "n of m" title that follows the page. The pager stays a React Native `FlatList`. The screenshots come from the game query, which is already cached. `screenshot-row.tsx` loses its `Modal`.

### Watch link (E)

20. "All watch options" becomes a `PlatformButton` in a new `link` variant (SwiftUI `.borderless` with the `arrow.up.right` symbol, and a Material `TextButton`). It keeps `openLink` and the "opens in the browser" label. Provider logos stay as they are.

### Season navigation (G)

21. **iOS:** Previous and Next become a bottom `Stack.Toolbar`, on Liquid Glass on iOS 26, with "‹ {previous name}" at the leading edge and "{next name} ›" at the trailing edge. They use the same `router.replace`, and each side is hidden when there is no season there.
22. **Android:** keeps the `SeasonNav` buttons at the end of the list.

### Skeletons (H)

23. The screens that are now SwiftUI draw their loading state as SwiftUI rows with `.redacted(.placeholder)`: the season list's episode rows on iOS, and any form section waiting on data. The redacted rows are hidden from VoiceOver, and the screen announces the wait once, as it does now.
24. `components/skeleton.tsx` stays for every React Native screen.

### Tests

25. `jest.setup.ts` gains stand-ins for `SecureField`, `TextField`, `Toggle`, `ConfirmationDialog`, `SwipeActions`, `ContextMenu`, `List` and the `redacted` / `refreshable` modifiers.
26. New or updated tests:
    - each form submits, shows field and form errors with the alert role, and shows or hides the password
    - Delete account writes only after the dialog confirms
    - the season list's swipe and menu actions call the same writes, and an unaired episode offers no Watched action
    - the season rows link to the right route
    - the screenshot route clamps `index`
    - the watch link opens the provider URL
    - Android's episode menu works
27. `ui-boundary.test.ts` still holds: every `@expo/ui` and `expo-glass-effect` import is in `src/components/native/`.

## Expected files

- New in `apps/mobile/src/components/native/`:
  - `auth-form*.tsx` and its props / model files, covering sign in, sign up, forgot password and reset password through one form view that takes sections
  - `password-form*.tsx` for Change password and Delete account, including the confirmation dialog
  - `episode-list.tsx` and its props file
  - `episode-menu.android.tsx`
  - `season-rows*.tsx`
  - `redacted-rows.tsx`
- Changed:
  - `app/sign-in.tsx`, `app/sign-up.tsx`, `app/forgot-password.tsx`, `app/reset-password/app.tsx`
  - `screens/change-password-screen.tsx`, `screens/delete-account-screen.tsx`, `screens/season-screen.tsx`, `screens/show-screen.tsx`
  - `components/episode-row.tsx`, `components/screenshot-row.tsx`, `components/title-extras.tsx`, `components/season-nav.tsx`
  - `native/platform-button*` (the `link` variant), `native/sheet-copy.ts`
  - `jest.setup.ts`, tests
  - `apps/mobile/AGENTS.md` (native controls list)
- New route: `src/app/(tabs)/(index,search,library,account)/games/[id]/screenshots.tsx`, plus its `Stack.Screen` entry in that `_layout.tsx`.
- Removed when unused: `components/form-field.tsx` (and its test, with the cases moved to the new forms), and the auth screens' `KeyboardAvoidingView` wrappers.
- Version files from `pnpm version:bump`, and this plan.

## Requirements

- Every touch target is at least 44pt (48dp on Android), and text follows Dynamic Type.
- Errors are never silent: a failed write or expired session shows visibly and is announced.
- The episode, season and show rules (eligibility, specials, Undo, separate ratings) stay in core and in the existing hooks; only the drawing changes.
- Every state is covered: loading (redacted or skeleton), empty, error (`StatePanel`), missing image, signed out.
- No new dependencies.

## Security considerations

- Password fields keep `secureTextEntry` behaviour when hidden, with no autocorrect and `textContentType` / autofill hints (`password`, `newPassword`, `username`, `emailAddress`), so Password AutoFill and strong-password suggestions work.
- No password or token reaches logs or test snapshots.
- The confirmation dialog only adds a step; the server still requires the typed confirmation and the session.
- The screenshot route validates `id` and `index` and shows only the URLs the API returned.

## Acceptance criteria

1. All six forms are SwiftUI `Form` screens on iOS and Material cards on Android, with no glass fields left. `AuthIntro` heads the auth forms.
2. "Show password" reveals and hides each password field, and AutoFill offers saved and new passwords.
3. A wrong password shows the form error as an announced top section. Field errors sit under their fields.
4. Delete account deletes only after the destructive dialog confirms.
5. On iOS, the season screen is a native list: a full trailing swipe marks or unmarks an aired episode, a leading swipe opens Rate, and long press offers Watched / Unwatch, Rate and Clear rating, each with today's Undo. Pull to refresh works.
6. On Android, long-pressing an episode opens the Material menu, and the swipe works as before.
7. The show screen's seasons are native rows with poster, meta and your rating, and they open the season.
8. Screenshots open full screen with Done and "n of m", and swiping changes the count.
9. "All watch options" is a native link button that opens the browser.
10. Previous and Next season are in the bottom toolbar on iOS and replace the season.
11. The season screen loads with redacted placeholder rows on iOS.
12. `ui-boundary.test.ts` passes, and the PR has one version bump.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (core, web, mobile), `npx expo-doctor` (compared with `main`). `pnpm build` and `pnpm test:db` aren't needed, because no web or database code changes.

## Manual test steps (iOS simulator, iPhone 18 Pro, Metro running)

1. Sign out. Open Account, then Sign in: the form shows `AuthIntro` as its header. Enter a wrong password: an announced error section appears. Toggle "Show password". Sign in with the seed user.
2. Open Sign up, Forgot password and a reset link (`bestats://reset-password/app?code=...` from the local Inbucket): each is a `Form` with the same parts.
3. Account → Change password: submit a mismatch, then a valid change.
4. Account → Delete account with a throwaway user: type the confirmation, tap Delete, cancel the dialog (nothing happens), then confirm. You are signed out.
5. Open a show → season: redacted rows show while it loads, then native rows with thumbnails. Swipe an aired episode fully to the left: it is marked, with Undo. Swipe from the leading edge: the score sheet opens. Long press: the menu offers Unwatch, Rate and Clear rating. An unaired episode has no Watched action. Pull to refresh.
6. Use the bottom toolbar's Next and Previous; Back returns to the show.
7. On the show screen, the season rows show poster, meta and your rating, and tapping one opens the season.
8. Open a game with screenshots: tap the third one, check the "3 of n" title, swipe, then tap Done.
9. On a movie, tap "All watch options": the browser opens.
10. Repeat steps 1 and 5 at the largest accessibility text size, and check focus order with VoiceOver's rotor in Accessibility Inspector.
11. Android: blocked (no SDK on this machine); Jest only.

## Build notes (2026-11-30, iPhone 18 Pro simulator, iOS 27.2)

- **Decision 21 changed by the owner:** the bottom `Stack.Toolbar` sat under iOS 27's floating tab bar (the accessibility tree marked its button covered), so Previous and Next season are header chevrons on iOS (`chevron.left` / `chevron.right`, named "Previous season, Season 1").
- **Decision 5:** the auth heading and line are SwiftUI text on a bare row (no row card) rather than the old `AuthIntro` in `RNHostView`. It has the same words and header trait, and the text styles follow Dynamic Type. `auth-intro.tsx` is gone.
- **Decision 13:** each native episode row shows its number, air date, runtime and TMDB rating on one meta line, and two lines of overview. The tap does nothing; swipe and the long press menu carry the actions, and VoiceOver reaches them through its actions rotor.
- A SwiftUI field reads its placeholder as its name, so Delete account's field has no "DELETE" placeholder.
- `RNHostView` drew nothing for a bare `expo-image`, or for a view sized by aspect ratio alone. Posters and thumbnails sit in a plain view with a fixed width and height.
- On iOS 27 the confirmation dialog is a popover anchored to the Delete button; tapping outside cancels it.
- Checked by hand: sign in (empty submit errors, Show password keeps the text), Delete account (dialog opens, dismissing writes nothing), season rows open the season, header chevrons replace the season, full swipe marks an episode with Undo, long press menu and Rate open the score sheet, screenshots open at the tapped page and the title follows the swipe.
- **Decision 8 changed in the build:** SwiftUI has no alert role, so the form-level error is a SwiftUI `Label` in the top section and `useAnnounceRefusal` (`components/form-alert.ts`) speaks it with `announceForAccessibility`, which is what the role did on iOS. Android's Material form keeps the role on its wrapper.
- Not covered: Android on a device (no SDK; Jest covers its episode menu in `season-android.test.tsx`, which maps the episode list and card menu to their `.android` files), VoiceOver itself, and the loading skeleton on screen (it shows only for a moment).

## Review fixes (2026-11-30)

- **Decision 6:** swapping `SecureField` for `TextField` dropped the field's focus. The replacing field now mounts with `autoFocus` when the one it replaces had focus (`onFocusChange`); Jest checks it, a device check is still owed.
- **Decision 26:** the leading Rate swipe and Android's episode menu now have tests. The watch link was already covered: `title-extras.test.tsx` presses the `link` variant by its role and name.
- **Expected files:** the build used `native-form.tsx` (one form for every auth and account screen) instead of `auth-form*` and `password-form*`, `episode-list.android.tsx` instead of `episode-menu.android.tsx` (the menu is `CardMenu`, reused), and `EpisodeListSkeleton` with `redacted(.placeholder)` instead of `redacted-rows.tsx`.

## Owner changes outside this plan (2026-11-30)

Asked for while checking the build on the simulator; none changes a rule. Each is recorded in `apps/mobile/AGENTS.md`.

- Every date pill leads with the icon key's calendar (01871de8), and a show card's pill spans the poster, since show cards carry no button (af585557).
- A personal score pill's Liquid Glass is tinted the darker score plate under its cyan rim (a30e63ec).
- IGDB's logo on About is sized by its letters to match TMDB's (11407f6d).
- An iOS form's heading is inset so the row's edge no longer cuts it (bdfbb916).
- Up next and Coming soon card actions: see `prompts/mobile-card-quick-actions.md`, Changed later.
