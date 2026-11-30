# Native controls (feat/mobile-native-segmented-switch, PR #123)

Part 1 (shipped in commit 5118ae76) replaced the media switch. Part 2, below it, extends the same PR to every glass control that has a platform equivalent.

# Part 1: the media switch as the system segmented control

## Goal

Replace the hand built Shows, Movies, Games switch (a copy of the bottom tab bar) with the platform's own segmented control: SwiftUI's segmented `Picker` on iOS and Material 3 segmented buttons on Android, both through `@expo/ui`. Decided in a grilling session with the user on 2026-11-29 (9 questions, all answered "yes" to the recommendation).

## Inspected code

- `apps/mobile/src/components/media-switch.tsx`: `MediaSwitch` (Home, Search, reads `useMediaType`) and `MediaSwitchView` (Library, its own type). Today a `LiquidBar` with `Pressable` segments, a `MediaSymbol` over each label, an animated `LiquidCapsule`, a Reanimated spring and a Gesture Handler v3 drag (prompts/mobile-media-switch-glass.md).
- `apps/mobile/src/components/glass/liquid-bar.tsx`: `LiquidBar` (also used by `components/search-field.tsx`) and `LiquidCapsule` (only the switch).
- `apps/mobile/src/components/icons/media-symbol.tsx` and `icons/index.ts`: `MediaSymbol`, `MEDIA_SYMBOL_SIZE`, the app's only `expo-symbols` importer.
- `apps/mobile/src/components/pinned-bar.tsx` (`PinnedBar`, `usePinnedBar`, measured height and fade), `screens/home-screen.tsx`, `search-screen.tsx`, `library-screen.tsx`.
- `apps/mobile/src/app/(tabs)/_layout.tsx`: `NativeTabs`, unchanged.
- Tests: `src/components/media-switch.test.tsx`, `src/__tests__/catalog-screens.test.tsx` and `library-screen.test.tsx` (query `getByRole("tab", { name })`), `src/theme/ui-boundary.test.ts` (glass and symbols import rules), `jest.setup.ts` (mocks for `expo-glass-effect`, `expo-symbols`, `GestureDetector`, `usePanGesture`; `GestureDetector` stays for `swipe-row.tsx`), `src/test-utils/reanimated-mock.ts`.
- Expo SDK 58 docs: `sdk/ui/swift-ui/picker`, `sdk/ui/swift-ui/host`, `sdk/ui/swift-ui/modifiers`, `sdk/ui/jetpack-compose/segmentedbutton` (recommended `@expo/ui` `~58.0.30`).

## Skills used

`grilling` (decisions); `expo-router`, `expo-design-system` and `react-native-testing` for the build; versioned Expo docs per `apps/mobile/AGENTS.md`.

## Decisions and assumptions

1. iOS: `<Host>` with `<Picker modifiers={[pickerStyle("segmented"), controlSize(...)]} selection onSelectionChange>`, one `<Text modifiers={[tag(type)]}>` per type, from `@expo/ui/swift-ui`. Android: `<Host>` with `SingleChoiceSegmentedButtonRow` and three `SegmentedButton`s, `selected` and `onClick`, labels in `SegmentedButton.Label`, from `@expo/ui/jetpack-compose`. (Q1, Q2)
2. Segments are text only: "Shows", "Movies", "Games", in today's order. (Q3)
3. Placement is unchanged: the control sits inside today's `PinnedBar` on Home, Search (above the search field) and Library, with the fade behind it; `usePinnedBar` measures the new, shorter height, so content padding and the refresh spinner follow. Bottom tabs untouched. (Q4)
4. Size: the largest `controlSize` that renders well on the Picker (try `extraLarge`, then `large`), with vertical padding on the `Host` so each segment's tap area is at least 44pt (AGENTS.md section 3). Measured in the iPhone 18 Pro simulator (iOS 27.2): `extraLarge` draws about 47pt tall, so no extra padding was needed. (Q5)
5. Colours: iOS uses the system default (no `tint`; the Host is dark scheme, as the app is dark only). Android maps `colors` to existing tokens through `tokenColor`: neutral active container, `color-foreground` content, `color-border` borders; no `color-primary`. No new colour values (`design-tokens-boundary.test.ts`). (Q6)
6. The system owns motion, drag between segments, Reduce Motion, Liquid Glass on iOS 26 and the plain look before it. The custom capsule, spring and drag go.
7. `MediaSwitch` and `MediaSwitchView` keep their names and props, so the three screens change only if the layout needs it.
8. `@expo/ui` is imported only in `components/media-switch*` files, a new `ui-boundary.test.ts` rule beside the glass and symbols rules. Assumption: a `media-switch.ios.tsx` / `media-switch.android.tsx` split (shared `OPTIONS` in one module) if one file cannot import both trees cleanly.
9. Clean up: delete `LiquidCapsule`, `MediaSymbol`, `MEDIA_SYMBOL_SIZE` and its export. `expo-symbols` then has no importer, so it is uninstalled and its Jest mock and boundary test go. `usePanGesture` leaves `jest.setup.ts` if nothing else uses it; `GestureDetector` stays for `swipe-row.tsx`. `LiquidBar` and `search-field.tsx` stay as they are. (Q7, Q8)
10. A follow-up note in `prompts/mobile-media-switch-glass.md` says its switch was replaced by this plan; `apps/mobile/AGENTS.md` names the new control.
11. Dependency: `npx expo install @expo/ui` (SDK 58 version). Native module: needs a dev client rebuild and a new store build; an OTA update cannot reach older builds (fingerprint runtime policy changes).
12. Accessibility: the native control announces each segment and its selected state on both platforms; the iOS `Picker` `label` is "Media type". Verified with VoiceOver in the simulator.

## Expected files

- `apps/mobile/package.json`, `pnpm-lock.yaml` (`@expo/ui` added, `expo-symbols` removed)
- `apps/mobile/src/components/media-switch.tsx` (or `.ios.tsx` / `.android.tsx` plus a shared module)
- `apps/mobile/src/components/media-switch.test.tsx`
- `apps/mobile/src/components/glass/liquid-bar.tsx` (drop `LiquidCapsule`)
- `apps/mobile/src/components/icons/media-symbol.tsx` (deleted), `icons/index.ts`
- `apps/mobile/src/components/pinned-bar.tsx` (only if spacing needs it)
- `apps/mobile/jest.setup.ts` (an `@expo/ui` mock that draws each segment as a pressable with role `tab`, name and selected state, so screen tests keep their queries; old mocks out)
- `apps/mobile/src/theme/ui-boundary.test.ts`
- `apps/mobile/src/__tests__/catalog-screens.test.tsx`, `library-screen.test.tsx` (only if the mock changes their queries)
- `apps/mobile/AGENTS.md`, `prompts/mobile-media-switch-glass.md`
- Version files from `pnpm version:bump`

## Requirements

1. Home, Search and Library show the system segmented control with Shows, Movies, Games; picking one changes the type exactly as today (Home and Search share it, Library has its own).
2. The selected segment always matches the screen's type, including after returning from a title and after Search adjusts its params.
3. Each segment's tap area is at least 44pt tall; labels stay one line at large Dynamic Type sizes (the system control's own scaling; cap through the Host's `dynamicTypeSize` if it breaks the bar).
4. Content, loading, empty, error and signed out states still start below the pinned control.
5. Android draws Material segmented buttons with token colours.
6. No unused code, dependency or mock is left behind.

## Security considerations

None new: a UI-only change, no data, network or auth paths. `@expo/ui` is an official Expo package added through `expo install`.

## Acceptance criteria

- The three screens use the native control on iOS and Android; nothing of the hand built switch remains.
- VoiceOver reads each segment and whether it is selected.
- `pnpm typecheck`, `pnpm lint`, `pnpm test` pass from the repo root.
- iOS simulator check done; Android emulator done, or reported blocked.

## Automated checks

From the repo root: `pnpm typecheck`, `pnpm lint`, `pnpm test` (Jest for the app: switch component, catalog screens, library screen, UI boundary). No `pnpm build` or `pnpm test:db` (web and database untouched). `npx expo-doctor` in `apps/mobile`.

## Manual test steps

1. `orb start` is not needed (no Supabase change); run `pnpm dev:docker` only if signed in screens need local data. In `apps/mobile`: `npx expo run:ios` to rebuild the dev client (new native module), then `npx expo start --dev-client --clear`.
2. Home: tap Shows, Movies, Games; the grid changes type each time. Drag across the control; the selection follows (system behaviour).
3. Search: the control sits above the search field; switch type with a query typed; results change type with no frame of the old results; open a title, go back, the selection is kept.
4. Library (signed in): switch type; pages and cards change; Library's type stays separate from Home's.
5. Library signed out: the control still shows above the signed out state.
6. Pull to refresh on each screen: the spinner shows below the control.
7. VoiceOver on: each segment reads its name and selected state; double tap switches.
8. Settings, Accessibility: Reduce Motion and Larger Text (largest size) on; the control still fits and works.
9. Android emulator (if set up): `npx expo run:android`; repeat steps 2 to 4; segmented buttons use the app's colours. If no emulator exists, report blocked.

## Build notes (2026-11-29)

- One file per platform: `media-segments.tsx` (iOS, and Jest's default) and `media-segments.android.tsx`, sharing `media-options.ts`; `media-switch.tsx` keeps `MediaSwitch` and `MediaSwitchView`.
- Android colours: active container `color-secondary`, inactive `color-background`, content `color-foreground`, borders `color-border`.
- Simulator: the first `expo run:ios` pod install left `ExpoUI` out of the module provider ("Cannot find native module 'ExpoUI'"); a second `pod install` added it and the build ran. The first build also failed on `missing required module 'SwiftOnoneSupport'` from the precompiled `ExpoModulesWorklets` with stale DerivedData; a clean prebuild fixed it.
- At the largest accessibility text size the segment labels stay on one line; the system control barely grows.
- Android: no Android SDK on this machine, so the emulator check is blocked.

# Part 2: native controls for every glass control

## Goal

On the same branch and PR (#123), replace every glass control that has a platform equivalent with the platform's own control through `@expo/ui`, move floating feedback to real Liquid Glass, and leave content surfaces on `GlassPlate`. Decided in a second grilling session with the user on 2026-11-29 (four rounds, every recommendation accepted), checked against the `expo-router`, `expo-design-system` (native slop tells 1, 6, 7 and 11), `vercel-react-native-skills` (`ui-native-modals`, `ui-menus`) and `react-native-best-practices` skills and the installed `@expo/ui` 58.0.30 types.

## Inspected code

- Library page pills: `PagePills` in `src/screens/library-screen.tsx` (a horizontal `ScrollView` of `GlassPlate` pills with role `tab`); pages from core's `libraryPages` (`packages/core/src/catalog/library-list.ts`): 3 for shows and movies, 4 for games (Coming soon, Want to play, Playing, Finished).
- Menus: `openAlertMenu` in `src/components/card-link.tsx` (Android `Alert`), `card-menus.ts`; iOS `Link.Menu` stays.
- Sheets: `src/components/score-sheet.tsx` (RN `Modal`, 1 to 10 grid, Clear rating, release gate line) used by the movie, game and season screens; `src/components/filters-sheet.tsx` (RN `Modal`, drill-in pages, `ChevronRow`, `platform-picker.tsx` checkboxes with max and search).
- Search: `src/screens/search-screen.tsx`, `src/components/search-field.tsx` (the last `LiquidBar` user), `src/app/(tabs)/_layout.tsx` (`NativeTabs`, Search second), `src/app/(tabs)/(index,search,library,account)/_layout.tsx` and `src/theme/stack-options.tsx` (`headerShown: false` for Search).
- Lists: `src/screens/account-screen.tsx`, `about-screen.tsx`, `delete-account-screen.tsx`, `components/chevron-row.tsx`, `components/glass-panel.tsx`.
- Buttons: `src/components/glass-button.tsx` (variants `primary`, `glass`, `destructive`; `busy`, `icon`, `iconAfter`, `score`), 42 call sites in 22 files; `card-action-button.tsx`, `season-nav.tsx`, the password eye in `form-field.tsx`.
- Floating feedback: `components/toast.tsx`, `offline-banner.tsx`, `glass-pill.tsx` (poster badges), `components/glass/liquid-bar.tsx` (`useLiquidGlass`).
- Tests: `src/__tests__/*` (catalog, library, title, tracking, account, toast, search field, card menu suites), `src/theme/ui-boundary.test.ts`, `jest.setup.ts`.
- `@expo/ui` 58.0.30 types: SwiftUI `BottomSheet` (`isPresented`, `onIsPresentedChange`, `fitToContents`), `Form`, `List`, `Section`, `Toggle`, `Button` with `buttonStyle("glass" | "glassProminent")` (iOS 26+), `glassEffect`; Compose `ModalBottomSheet`, `DropdownMenu` (`expanded`, `onDismissRequest`), `ListItem`, `Checkbox`, `Button`, `Snackbar`.

## Skills used

`grilling`, `expo-router` (tabs, search, form sheets, toolbars), `expo-design-system` (native slop), `vercel-react-native-skills`, `react-native-best-practices` (profiling), `react-native-testing` for the tests; versioned Expo SDK 58 docs per `apps/mobile/AGENTS.md`.

## Decisions and assumptions

1. Same branch, same PR, one commit per family in the order below, each building with tests green; the PR description is updated after each. Android is reported blocked (no SDK on this machine).
2. A native control wherever one exists; real Liquid Glass for floating feedback; content surfaces (poster and library cards, episode rows, detail and landing sections, skeletons, `Notice`, `FormField`) stay `GlassPlate`. Android: Material 3 in neutral tokens, as part 1; floating feedback keeps `GlassPlate` there.
3. Below iOS 26: native buttons use `bordered` / `borderedProminent`; floating feedback keeps `GlassPlate` through `useLiquidGlass`. The deployment target is unchanged.
4. Native controls keep the system font (SF, Roboto); React Native text stays Inter.
5. Every `@expo/ui` and `expo-glass-effect` import lives in a new `src/components/native/` folder (segments, sheet, menu, button, list, glass surface); part 1's `media-segments*` files and `glass/liquid-bar.tsx` move there. `ui-boundary.test.ts` allows those imports only in that folder.
6. **Library page pills** (commit 1): a native segmented control in the list header under the pinned media switch, where the pills were, at the default `regular` size (about 31pt), so it reads as a quiet level below the `extraLarge` switch, a written exception to the 44pt rule (AGENTS.md section 3) the owner chose on 2026-11-29 after `large` (48pt) looked too heavy; labels from core's `libraryPageName`; the four game segments are checked at the `accessibility1` cap and any truncation is reported, not hidden. Amended 2026-11-29 with the owner's sign off on the build as shipped; the first draft put the segments inside `PinnedBar` at the default size.
7. **Menus** (commit 2): Android's long press opens a Compose `DropdownMenu` anchored to the card, with the same enabled, disabled and destructive actions; screen reader actions stay; iOS `Link.Menu` unchanged.
8. **Score sheet** (commit 3): SwiftUI `BottomSheet` (`fitToContents`) on iOS and `ModalBottomSheet` on Android; "Your score", a 1 to 10 grid of native buttons with the current score prominent, Clear rating and the release gate line keep today's words (core's `CLEAR_RATING_LABEL`) and behaviour.
9. **Filters sheet** (commit 4): the same native sheet; inside, SwiftUI `Form` and `Section` on iOS, `ListItem` sections on Android; sub pages become drill-in rows; platforms become `Toggle` (iOS) or `Checkbox` (Android) rows with the max selection and the name search kept.
10. **Search** (commit 5): `role="search"` on the Search trigger, moved last (Home, Library, Account, Search; on iOS 26 a separate glass search button). Search shows its native stack header titled "Search", `headerSearchBarOptions` (capped at `MAX_QUERY_LENGTH`) replaces `SearchField`, Filters moves to `Stack.Toolbar` (iOS) or `headerRight` (Android), and the media switch stays pinned under the header. `SearchField` and `LiquidBar`'s field use go; the query param, shareable state and the per type param reset keep working.
11. **Account and About** (commit 6): native grouped lists (SwiftUI `Form` / `Section`, Compose `ListItem` sections) replace `ChevronRow` and `GlassPanel` there; the auth and password forms keep `FormField`.
12. **Buttons** (commit 7): `GlassButton` keeps its props; inside it draws a native button: `glass` variant as `.glass`, `primary` as `.glassProminent`, `destructive` with the destructive role, `busy` as a native progress view with the label kept for screen readers, `score` keeps the cyan tint so a personal score stays visibly distinct from community ratings (AGENTS.md section 9). `CardActionButton`, `SeasonNav` and the password eye follow. Before and after, title screen scrolling is profiled with `agent-device react-devtools`; if one `Host` per button costs frames, dense rows (episode rows) keep a lighter button and the PR records the numbers.
13. **Floating feedback** (commit 8): Toast, Offline banner and the poster badges draw a shared Liquid Glass surface from `components/native/` on iOS 26 and later without Reduce Transparency, `GlassPlate` otherwise; `Notice` stays.
14. Unchanged: the screenshot viewer (only its close button changes through decision 12), Home's and Library's hidden headers and pinned bars, content cards.
15. Last commit: one `pnpm version:bump` for the whole PR, to 0.0.101; the extra release commits made along the way were dropped with a rebase and a force push on 2026-11-29, at the owner's request. `apps/mobile/AGENTS.md` is updated in the commit of each family it describes.
16. Native modules: no new dependency (`@expo/ui` and `expo-glass-effect` are installed); a dev client rebuild is needed only if a new `@expo/ui` view needs pods it lacks.

## Expected files

- New `apps/mobile/src/components/native/` (segments, page segments, sheet, menu, button, list, glass surface, with `.android.tsx` twins); part 1's `media-segments*.tsx` and `glass/liquid-bar.tsx` moved in.
- `src/screens/library-screen.tsx`, `search-screen.tsx`, `account-screen.tsx`, `about-screen.tsx`, `delete-account-screen.tsx`, `movie-screen.tsx`, `game-screen.tsx`, `season-screen.tsx`.
- `src/components/card-link.tsx`, `score-sheet.tsx`, `filters-sheet.tsx`, `platform-picker.tsx`, `glass-button.tsx`, `card-action-button.tsx`, `season-nav.tsx`, `form-field.tsx`, `toast.tsx`, `offline-banner.tsx`, `glass-pill.tsx`, `chevron-row.tsx`, `glass-panel.tsx`; `search-field.tsx` deleted.
- `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/(index,search,library,account)/_layout.tsx`, `src/theme/stack-options.tsx`.
- `jest.setup.ts` (stand ins for each new `@expo/ui` view with roles, names and states, so tests query by role), `src/theme/ui-boundary.test.ts`, the affected `src/__tests__/*` and component tests.
- `apps/mobile/AGENTS.md`, this plan, PR #123's description, version files.

## Requirements

1. Each family's controls are the platform's own on iOS (Liquid Glass on 26+) and Android, with the behaviour, copy and states they have today: loading, empty, error, disabled, busy, signed out, release gate.
2. Every control keeps a 44pt tap area, a screen reader name, role and state, and works at the largest text size (the system's own scaling; caps only where part 1 already caps).
3. Tracking writes, Undo, haptics and toasts behave as today; no false success (AGENTS.md section 11).
4. A personal score stays visibly distinct from TMDB and IGDB ratings.
5. Search keeps its URL params, per type reset with no frame of old results, query length cap, filters and pagination.
6. No colour literal (`design-tokens-boundary.test.ts`); Android colours come from tokens.
7. No unused component, mock or export is left behind.

## Security considerations

UI only: no data, network, auth or cache path changes. Search's query still passes `MAX_QUERY_LENGTH` and core's param validation; Account and Delete account keep their existing session checks and server calls. No new dependency.

## Acceptance criteria

- The eight families ship as separate commits on PR #123, each with typecheck, lint and tests green.
- On the iOS simulator every family works natively, with Liquid Glass where the system draws it.
- `ui-boundary.test.ts` fails on an `@expo/ui` or `expo-glass-effect` import outside `components/native/`.
- The PR records the before and after profile for the Buttons family.
- Android reported blocked.

## Automated checks

From the repo root after each commit: `pnpm typecheck`, `pnpm lint`, `pnpm test`; `npx expo-doctor` in `apps/mobile` at the end. No `pnpm build` or `pnpm test:db` (web and database untouched).

## Manual test steps

In `apps/mobile`: `npx expo run:ios` (rebuild only if pods changed), then `npx expo start --dev-client --clear`; signed in checks against `pnpm dev:docker` (OrbStack running).

1. Library: page segments under the media switch; switch pages for each type; Games shows four segments; largest accessibility text size keeps them usable.
2. Long press a card (iOS: native menu unchanged).
3. Movie page: open the score sheet, drag to dismiss, score 8, Clear rating; an unreleased movie shows the gate line with only Clear.
4. Search: Search is the last tab and turns into the search field on iOS 26; type a query, switch type, open Filters from the header, set genre, year, rating and (games) platforms up to the max; open a title, go back, state kept.
5. Account and About: grouped lists; every row opens its screen; Delete account still asks and works.
6. Buttons: sign in, sign up, mark watched, track, season nav, password eye; busy and disabled states; profile a title screen scroll before and after.
7. Toast with Undo, offline banner (network off), poster badges on Liquid Glass; Settings, Accessibility, Reduce Transparency on: all fall back to `GlassPlate`.
8. VoiceOver pass over each family: names, roles, selected and disabled states.
9. Android: blocked (no SDK); report it.

## Part 2 build notes

- Commit 1 (Library page segments): `Segments` in `components/native/` is generic over its option values and serves both the media switch and Library's pages; part 1's `media-segments*.tsx` were folded into it and `liquid-bar.tsx` moved to `native/`. The page segments stay where the pills were, in the list header under the pinned switch, not inside `PinnedBar` (decision 6 said pinned; keeping the pills' place avoids a layout change). The default SwiftUI size measured 31pt, under the 44pt rule, so they draw `large` (48pt, the same height `extraLarge` measured). At the largest accessibility text size the four game labels stay whole on one line. On 2026-11-29 the owner found `large` too heavy and chose `regular` (about 31pt) as a written exception to the 44pt rule; Android's Material segments are unchanged.
- Commit 2 (Android card menu): `CardMenu` in `native/card-menu.android.tsx` draws Compose's `DropdownMenu` in a 1pt `Host` at the card's top left corner, opened by the card's long press; the iOS file draws nothing. Material menus dismiss by a tap outside, so core's now unused `CATALOG_CARD_ACTION_LABELS.cancel` went. Android is unverified on a device (no SDK); Jest covers it with a Compose stand in.
- Commit 3 (score sheet): `native/score-sheet.tsx` and its Android twin replace the React Native `Modal`; the sheet is the system's, so `SHEET_DIM` went and the contrast test's sheet role now covers only the filters sheet, a full screen modal over its own page background. `native/system-glass.ts` picks `glass` / `glassProminent` on iOS 26 and later and `bordered` / `borderedProminent` before. Simulator: the sheet draws in Liquid Glass, 8 shows prominent cyan with dark text and reads selected, Clear rating and Done close it.
- Commit 4 (filters sheet): the rules stay in `components/filters-sheet.tsx`, which hands `native/filters-sheet.tsx` a `FiltersModel`; `platform-picker.tsx` went (its tests now drive the native platforms view), and with it `INPUT_CLASS` and the `sheet` plate role, which nothing draws any more. iOS: a `Form` with hidden background in the system sheet, genres and platforms as `Toggle`s, Year and Rating as menu `Picker`s, the whole sheet tinted `color-primary` (near white, as the tab bar) instead of system blue, Done a plain glass button. Simulator: a genre toggle enables Clear filters, the platform search narrows to Nintendo Switch and Switch 2, a ticked platform shows `Platforms (1)`, Clear filters resets and disables itself, Done closes. The accessibility tree lists each toggle's switch as a second element named "0" beside the labelled one; VoiceOver itself was not run.
- Commit 5 (Search): Search is the last tab with `role="search"`; its screen has a clear native header titled Search with Filters in `Stack.Toolbar`, `Stack.SearchBar` replaces `SearchField` (deleted), and the media switch is pinned under the header. iOS hid the navigation bar while the search was active, so the bar passes `hideNavigationBar={false}` and `obscureBackground={false}`. A Filters icon with a `Stack.Toolbar.Badge` drew no badge and its spoken name stayed "Filters" after a change on iOS 27, so the button is the words `Filters` / `Filters (n)`, which update. `MAX_QUERY_LENGTH` is enforced by cutting the text and writing it back through the bar's ref. `LiquidBar` has no user until commit 8 reuses it. Simulator: the Search tab turns into the Liquid Glass search field beside Home; typing runs the title search; Clear filters empties the bar; one genre shows `Filters (1)`.
- Commit 6 (Account and About): a non-scrolling `Form` for the rows alone collapsed to zero height inside Account's scroll view, so, with the owner's choice on 2026-11-29, both screens became whole SwiftUI `Form`s (Material cards on Android) filling the screen under the native header; the screens keep their rules and pass a model. `RNHostView` carries the logos and icon key. Writing the saved username through the field's ref threw "Unable to find the 'TextFieldView' view" before mount, so the field is bound to `useNativeState`. `ChevronRow` went; `GlassPanel` stays for Delete account and the skeleton. Simulator: Account signed in (username section first while unclaimed, Sign out, the three rows, Delete account in the destructive token) and About (version, icon key, both logos and notices, legal rows with an outward arrow, credit line) draw over the page background; the large title shows but did not collapse in the check, as the content fit the screen.
- Commit 7 (buttons): `GlassButton` keeps its props and draws `native/glass-button.tsx`; no call site changed. The prominent style takes `color-secondary` (the system default was blue, and white would break decision 12 of the parity plan). A cyan prominent fill made the score trigger's label hard to read, so `score` stays glass with the label and star in the personal cyan. Profile of a show page scrolled three times up and down with `agent-device react-devtools`: before 6 commits, 2.6 ms of rendering; after 6 commits, 2.5 ms; no render problems either time. That profiler sees React work only, so the native cost of one `Host` per button was not measured; scrolling looked smooth in the simulator. The old rim tests became tint and state tests.
- Commit 8 (floating feedback): `LiquidBar` became `LiquidSurface`, a Liquid Glass layer behind the children (so the plate's classes keep laying it out) or `GlassPlate` with the same props. Toasts, the offline banner and every `GlassPill` (poster badges and the title pages' genre, age and status pills, which share it) use it. Clear glass made a badge's white text hard to read over a bright poster, so pills and toasts tint the glass with their plate's dark token, and a personal score pill with the personal cyan. Simulator: Home's rating badges and the Matrix page's pills draw in Liquid Glass and stay readable; no toast came up in the check (unmarking an unrated movie raises none), so the toast is covered by its tests only.
