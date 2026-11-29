# Mobile media switch: the system segmented control (feat/mobile-native-segmented-switch)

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
