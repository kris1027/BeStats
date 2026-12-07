# Android tab icons: restore `AssetRegistry` through the NativeWind shim

## Goal

On Android, the four native tab icons (Home, Library, Account, Search) are missing, and every launch shows `Uncaught (in promise) TypeError: Cannot read property 'getAssetByID' of undefined` in the dev error overlay over the tab bar. Fix the cause so the Material Symbols icons draw and the error is gone. iOS is unaffected and must stay that way.

## Root cause (proven on the Android emulator, Medium Phone API 37)

1. `src/app/(tabs)/_layout.tsx` gives each tab `md="..."`. On Android, `expo-router`'s `NativeTabs` loads that icon through `expo-symbols` `unstable_getMaterialSymbolSourceAsync`, which calls `expo-font` `loadAsync` on the Material Symbols `.ttf`, which calls `expo-asset` `Asset.fromModule`.
2. `expo-asset/build/Asset.js` does `import { AssetRegistry } from 'react-native'` and then calls `AssetRegistry.getAssetByID(...)` (line 125).
3. NativeWind's Metro resolver (`react-native-css/dist/module/metro/resolver.js`, `nativeResolver`) redirects **every** `react-native` import outside React Native itself to `react-native-css/components`. The downloaded Android bundle shows that `Asset.js`'s `react-native` dependency is `react-native-css/dist/module/components/index.cjs`.
4. That shim lists React Native's exports one by one as getters. Compared against `react-native@0.88.1`'s `index.js`, exactly one is missing: `AssetRegistry`, which RN 0.88 made public. The shim therefore returns `undefined`, and the font load throws.

iOS never reaches this path: the `sf=` symbols need no font file. This branch (FlashList) did not cause it; it comes from the pinned `react-native-css@3.1.0-rc.1` together with RN 0.88.

`react-native-css@4.0.0-rc.1` already exports `AssetRegistry`, but `nativewind@5.0.0-rc.1` pins `react-native-css` to exactly `3.1.0-rc.1` (apps/mobile/AGENTS.md, NativeWind line), so upgrading is out of scope.

## Inspected code

`apps/mobile/src/app/(tabs)/_layout.tsx`, `apps/mobile/metro.config.js`, `apps/mobile/package.json`, `react-native-css@3.1.0-rc.1` (`metro/resolver.js`, `components/index.cjs` in `dist/module`, `dist/commonjs` and `src/components/index.cts`), `expo-asset@58.0.21` `Asset.js`, `expo-font@58.0.12` `FontLoader.js`, `expo-symbols@58.0.5` `materialImageSource.js`, `react-native@0.88.1` `index.js` and `src/private/assets/AssetRegistry.js`, the bundled Android JS.

## Skills used

`debug` (this investigation). `debug-nw` covers NativeWind setup; its checks were done by hand above.

## Decisions and assumptions

- Fix with a `pnpm patch` of `react-native-css@3.1.0-rc.1` that adds one getter, `get AssetRegistry() { return require("react-native").AssetRegistry; }`, to the three copies of the shim (`dist/module`, `dist/commonjs`, `src/components/index.cts`). The shim's own fallbacks already use `require("react-native")` this way, and the resolver leaves the shim's own imports alone (`isFromThisModule`).
- Rejected: wrapping Metro's `resolveRequest` to exempt `expo-asset` (it fixes one importer and leaves the gap for others); upgrading `react-native-css` (breaks NativeWind's exact pin).
- The patch is dropped when NativeWind moves to a `react-native-css` that ships the export. The regression test below fails loudly the next time RN adds an export the shim lacks.

## Expected files

- `patches/react-native-css@3.1.0-rc.1.patch` (new, written by `pnpm patch-commit`)
- `pnpm-workspace.yaml` (`patchedDependencies` entry, written by `pnpm patch-commit`) and `pnpm-lock.yaml`
- `apps/mobile/src/ui/theme/react-native-css-shim.test.ts` (new regression test)
- `apps/mobile/AGENTS.md` (one sentence on the NativeWind line: the patch and why)

## Requirements

- R1: The Android tab bar shows all four Material Symbols icons.
- R2: No `getAssetByID` error on an Android launch.
- R3: Every export that `react-native/index.js` declares is also declared by the `react-native-css/components` shim, so no `react-native` import silently becomes `undefined`.
- R4: iOS behaviour is unchanged.

## Security considerations

None. A one line change to a dev and runtime dependency's re-export; no data, auth or network change.

## Acceptance criteria

- AC-1: Android emulator, cold launch: Home, Library, Account and Search tabs each show their icon, and the error toast does not appear.
- AC-2: The new Jest test passes with the patch and fails without it.
- AC-3: The iOS simulator still shows the four SF Symbols tab icons.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (with the new test). `pnpm build` is not needed (no server code, routes or config change).

## Manual test steps

1. Start Metro with a clean cache: `cd apps/mobile && pnpm exec expo start --dev-client --clear`.
2. With the emulator up, forward ports: `adb reverse tcp:8081 tcp:8081` (and 3000, 54321 for the local server and Supabase).
3. Open the dev client at `exp+bestats://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081`.
4. Check that the tab bar shows four icons and no red error toast appears; switch through all four tabs.
5. Open the app on the iOS simulator and check the four tab icons there.

## Not in this fix

The Android dev client losing its Metro connection after a plain relaunch is environmental: it reconnects through the deep link in step 3 after `adb reverse`. With your OK I'll save that recipe as a memory note; no code change.
