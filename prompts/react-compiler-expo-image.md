# React Compiler cleanup and expo-image everywhere (scope M11)

## Goal

React Compiler is on (`app.json`, `experiments.reactCompiler`), so the app should not carry hand written `useMemo` and `useCallback` the compiler already does, and every image should go through `expo-image`. Today five files hold manual memos, and the page background's grain is the last React Native `Image`.

Done when (scope M11): no manual memo is left where the compiler handles it; no `Image` from `react-native`; tests and the look are unchanged.

## Inspected code

- Manual memos: `src/ui/open-link.ts` (`useCallback`), `src/ui/toast.tsx` (three `useCallback`, one `useMemo` for the context value), `src/features/catalog/media-type.tsx` (`useMemo` context value), `src/features/cards/card-states.ts` (`useMemo` for the chunks), `src/lib/session.tsx` (four `useCallback`, one `useMemo` context value). No `React.memo` anywhere.
- The one React Native `Image`: `src/ui/page-background.tsx`, the grain (`assets/images/grain.png`, 192 by 192, written by `pnpm grain` with `SIZE = 192`), tiled with `resizeMode="repeat"` at `page-grain-alpha` opacity and an `overlay` blend. Every other `<Image` in `src/` is already `expo-image` or `@expo/ui`'s `Image systemName`.
- The installed `expo-image` 58.0.18: `ImageContentFit` is `cover | contain | fill | none | scale-down`, and its types say the `repeat` resize mode "is not supported at all". So the grain cannot move by swapping the import.
- The compiler itself. I ran the installed `babel-plugin-react-compiler` 1.0.0 (the one `babel-preset-expo` 58 resolves) with a logger over every file in `src/`. Eight files fail to compile, so the compiler leaves them as plain code:
  - `src/lib/session.tsx`: "Handle TryStatement without a catch clause" (the `try/finally` in `signOutQuietly`). So `SessionProvider` is not compiled today and its manual memos are the only thing keeping its context value stable.
  - `src/features/auth/sign-in-screen.tsx`, `sign-up-screen.tsx`, `reset-password-screen.tsx`, `forgot-password-screen.tsx`: "Handle TryStatement with a finalizer" (`try/catch/finally` in `submit`).
  - `src/features/account/change-password-screen.tsx`: `try/finally` with no catch.
  - `src/features/cards/card-states.ts`: `useStableIds` reads a ref during render (`useCardStates` itself compiles).
  - `src/ui/launch-overlay.tsx`: writes Reanimated shared values with `.value =`, which the compiler treats as mutating a hook's return value.
  - `src/ui/skeleton.tsx`: `useRef(new Animated.Value(1)).current` reads a ref during render.
- `src/test-utils/reanimated-mock.ts`: its shared value already has `get()` and `set()`. React Native 0.88 exports `useAnimatedValue`. `src/ui/theme/ui-boundary.test.ts` and `src/test-utils/source-files.ts`: the pattern for a source scan test.

## Skills used

`develop` (this run), `react-native-best-practices` and `vercel-react-native-skills` (React Compiler and image guidance), `react-native-testing` for the tests. The `expo-image` and React Compiler facts above come from the installed packages, not memory.

## Decisions and assumptions

1. **Scope: every bailout, not just the memo files** (your answer on 2026-12-11). All eight files are made to compile, then every manual memo goes. Behaviour stays exactly the same.
2. **`try/finally` without changing what runs when.**
   - Where a `catch` exists (the four auth screens), a small module level helper `whileBusy(setBusy, work, onError)` in `features/auth/while-busy.ts` holds the busy flag up, runs `work`, calls `onError` on a throw, then drops the flag, in that order, as the `catch` and `finally` do today. It sits outside any component, so the compiler never has to lower the `try`. `reset-password` gets its "saved" result back from `work` instead of returning from inside the `try`.
   - Where there is no `catch` (`session.tsx`'s `signOutQuietly`, `change-password-screen.tsx`), the promise's own `.finally()` replaces the statement. A throw still skips the code after it, as now.
3. **`useStableIds` keeps the same contract with state, not a ref.** It keeps the last ids in `useState` and, when the ids' key changes, sets them during render (React's documented "store information from previous renders" pattern) and returns the new array at once. The compiler accepts it (checked with a probe).
4. **Launch overlay: Reanimated's `.set()`.** Every `x.value = ...` write becomes `x.set(...)`; reads inside worklets stay `.value`. This is Reanimated 4's recommended form under React Compiler.
5. **Skeleton: `useAnimatedValue(1)`** from `react-native` replaces `useRef(new Animated.Value(1)).current`.
6. **Grain: a grid of `expo-image` tiles** (your answer on 2026-12-11). `PageBackground` lays out `ceil(width / 192) * ceil(height / 192)` tiles of 192 points (about 15 to 24 on a phone), each `contentFit="fill"` with the same opacity and `overlay` blend the single image has now. The tiles never overlap, so each pixel blends exactly as before; `expo-image` decodes the file once and reuses it from memory. The tile size is a named constant next to a test that checks it matches the PNG's size, so a change to `pnpm grain` cannot quietly stretch it. The comment that says only React Native's `Image` tiles goes.
7. **Guard tests so it stays clean.**
   - `src/ui/theme/react-compiler.test.ts` runs the same compiler (1.0.0) over every source file and fails on any compile error, naming the file and reason. This needs `babel-plugin-react-compiler` (pinned to 1.0.0, matching `babel-preset-expo`) and `@babel/core` as `devDependencies` of `@bestats/mobile`, since pnpm does not let a test import a transitive package. The plugin runs on the TypeScript source before types are stripped, as in the Metro pipeline.
   - `ui-boundary.test.ts` gains two scans: no `useMemo`, `useCallback` or `memo(` from React in `src/`, and no `Image` imported from `react-native`.
8. **No visual change, no API change.** No server code, no migration, no deploy.
9. **Review follow ups (2026-12-11, after the code review).**
   - `whileBusy` moved to `src/lib/while-busy.ts`, since apps/mobile/AGENTS.md says code two areas share goes in the lower layer. Its `onError` is optional: without it, a throw passes on once the flag is down, as a `try` with only a `finally` does. Change password and `signOutQuietly` now use it too, in place of the promise's own `.finally()` (decision 2), so one helper holds the rule.
   - `session.tsx` registers its expired session handler through `useEffectEvent` (`onSessionExpired`), so the effect that installs it runs once and the handler always reaches the current sign out. It replaces the `useCallback` the compiler made redundant.
   - A third devDependency, `@types/babel__core`, gives the compiler test its `transformSync` types under strict TypeScript.
   - The compiler rule went into apps/mobile/AGENTS.md and `features/auth/AGENTS.md` through `/sync` on this branch.
   - `react-compiler.test.ts` also fails on `PipelineError` (a compiler crash) and `CompileSkip` (an opt out such as `"use no memo"`); `ui-boundary.test.ts` also finds a memo reached through a namespace import.
   - `title-header.tsx`'s scroll handler writes its shared value with `.set()`, as decision 4 asks of every write.

## Expected files

- `apps/mobile/src/ui/open-link.ts`, `src/ui/toast.tsx`, `src/features/catalog/media-type.tsx`, `src/features/cards/card-states.ts`, `src/lib/session.tsx`: memos removed (and the `try/finally` and `useStableIds` changes).
- `apps/mobile/src/lib/while-busy.ts` (new) and `while-busy.test.ts` (new); first written in `features/auth/` (decision 9).
- `apps/mobile/src/features/auth/sign-in-screen.tsx`, `sign-up-screen.tsx`, `reset-password-screen.tsx`, `forgot-password-screen.tsx`, `src/features/account/change-password-screen.tsx`.
- `apps/mobile/src/ui/launch-overlay.tsx`, `src/ui/skeleton.tsx`.
- `apps/mobile/src/ui/page-background.tsx`, plus a `page-background.test.tsx` (new) for the tile count and size.
- `apps/mobile/src/ui/theme/react-compiler.test.ts` (new), `src/ui/theme/ui-boundary.test.ts`.
- `apps/mobile/package.json`, `pnpm-lock.yaml` (three devDependencies, decision 9).
- `docs/scope/scope.md` (M11 status and Build it box). `apps/mobile/AGENTS.md` gets the compiler rule through `/sync` later, if you want it.

## Requirements

- R1. No `useMemo`, `useCallback` or `React.memo` in `apps/mobile/src/` outside tests.
- R2. Every source file in `apps/mobile/src/` compiles under React Compiler 1.0.0 with no error.
- R3. No `Image` imported from `react-native` in `apps/mobile/src/`.
- R4. The page grain covers the whole window at 192 point tiles, same opacity and blend, and stays hidden from screen readers and touches.
- R5. Sign in, sign up, forgot password, reset password and change password still drop their busy state after success, a refusal and a thrown error, and still show the unexpected error on a throw.
- R6. Sign out, account deletion and an expired session still end signed out and wipe private queries, and a failed sign out still releases the guard.
- R7. Card state reads keep their keys and request count when a screen re-renders with the same ids.

## Security considerations

No change to auth, tokens, RLS or the API. The session and sign out paths keep the exact order of their steps (decision 2), so a sign out still always wipes private data (root AGENTS.md section 11). The new devDependencies are build tools only; nothing reaches the app bundle.

## Acceptance criteria

- AC-1. `react-compiler.test.ts` passes: zero compile errors across `src/` (R2).
- AC-2. `ui-boundary.test.ts` passes with the two new scans (R1, R3).
- AC-3. The whole Jest suite passes unchanged apart from the new tests (R5, R6, R7).
- AC-4. On the iOS simulator, Home, a title page and Account look the same as on `main`: same grain, no seams between tiles, launch animation and skeleton pulse unchanged (R4).
- AC-5. Sign in, a wrong password and sign out work on the simulator (R5, R6).

## Automated checks

From the repo root: `pnpm typecheck`, `pnpm lint`, `pnpm test` (with the targeted `react-compiler`, `ui-boundary`, `while-busy`, `page-background`, `card-states`, `session` and auth screen tests). `pnpm build` because dependencies change. No `pnpm test:db` (no database change).

## Manual test steps

1. You may run `pnpm dev:docker` and `pnpm dev`, then open the app on the iOS simulator (clear Metro with `expo start --clear` if an edit does not show).
2. Watch the launch animation play and leave as before; tap during it to skip.
3. On Home, compare the background grain with a screenshot from `main`: same texture, no visible tile seams, in light of a scroll to the bottom.
4. Open a title page while loading: the skeleton pulses (and stays still with Reduce Motion on).
5. Sign in with a wrong password: the error shows and the button comes back. Sign in correctly, then sign out from Account: the library empties.
6. In Account, change the password with a wrong current one: the error shows and the form unlocks.
