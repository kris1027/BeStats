# M6: Feature folders in the mobile app

## Goal

Regroup `apps/mobile/src/` by feature instead of by file type: thin routes in `app/`, eight areas in `features/`, the design system in `ui/`, and only app wide plumbing in `lib/`. Files only move and imports change, so the app behaves exactly as before. A new Jest test keeps the layers one way, and each feature folder gets a short `AGENTS.md`.

The design is settled in [spec 0040](../docs/specs/0040-mobile-feature-folders/index.md) (status Proposed). This plan follows its folder map, its *Allowed edits*, its build plan and its acceptance criteria (AC-1 to AC-9), and adds only what the code inspection turned up.

## Inspected

- The whole `apps/mobile/src/` tree today: 229 files (`app/` 20, `components/` 100, `lib/` 65, `screens/` 15, `theme/` 8, `__tests__/` 18, `test-utils/` 2, `global.css`). Every file in `components/`, `screens/`, `theme/`, `__tests__/` and the moving part of `lib/` has a row in the spec's map.
- Imports that cross the new layers: `lib/query-client.ts` imports `CATALOG_QUERY_ROOT` from `./catalog` (the spec's allowed edit 1). No other staying `lib/` file imports a moving one. No file bound for `ui/` imports a future feature, except `lib/open-link.test.tsx` (it mounts `title-extras`), which is a test and skipped by the layer test.
- Relative imports: `ui/` files today reach into subfolders (`./glass/plate`, `./native/liquid-surface`, `./native/platform-button`); `liquid-surface.test.tsx` uses `../glass-pill`. Every `jest.mock("./x")`, `jest.requireActual`, `require("./x")` and `typeof import("./x")` in `lib/*.test.ts*`.
- Asset requires: `screens/about-screen.tsx` (`../../assets/legal/*.svg`, gains a level) and `components/page-background.tsx` (`../../assets/images/grain.png`, same depth in `ui/`, unchanged).
- The four auth routes (`sign-in`, `sign-up`, `forgot-password`, `reset-password/app`) hold their whole screen today and export only a default component. Tests import routes by `@/app/...` (`password-reset`, `account-screens`, `title-screens`, `session-notice`); that stays allowed.
- Path citations outside `src/`: `jest.setup.ts` (`src/components/swipe-row.tsx`), `src/global.css` (`src/theme/token-vars.ts`), `apps/mobile/AGENTS.md`. No code in `packages/core` or `apps/server` cites a mobile path.
- `package.json` Jest config (`moduleNameMapper` points at `src/test-utils/`, which stays), `tsconfig.json` (`@/*` to `./src/*`).
- Baseline on `main` today: `pnpm --filter @bestats/mobile test` gives **72 suites, 558 tests, all passing**.

## Skills used

`develop` (this flow), `expo-router` (routes stay in `src/app/`, non route code out of it), `react-native-best-practices` (direct imports, no barrels), `react-native-testing` (the moved screen tests keep `renderRouter` and RNTL v14).

## Decisions and assumptions

Everything in spec 0040 applies. On top of it:

1. **Relative imports into a subfolder become `@/` imports.** AC-7 allows `./x` only between files in the same folder, so `./glass/plate` in `ui/skeleton.tsx` becomes `@/ui/glass/plate`, and so on. This is allowed edit 6.
2. **The codemod resolves modules, not strings.** A throwaway Node script in the session scratchpad (never committed) takes one step's slice of the folder map, runs `git mv` for each file, then rewrites every specifier in `src/` (`from`, `import()`, `require`, `jest.mock`, `jest.requireActual`, `typeof import`) by resolving it to a module (path without extension or `.android`), looking up where that module now lives, and writing `./name` when both files share a folder, else `@/path`. Asset requires (`../../assets/...`) get recomputed relative paths. It also rewrites comments that cite a moved file path. I read every diff before committing.
3. **Auth route names.** Each auth route keeps its default export name style the tab routes use (`export default function SignInRoute() { return <SignInScreen />; }`), and the moved bodies become named exports (`SignInScreen`, `SignUpScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen`) as the spec names them.
4. **Test count after the move.** The 558 moved tests stay 558 and pass; the new `layer-boundary.test.ts` adds its own tests on top (73 suites). I report both numbers.
5. **Branch**: `feat/mobile-feature-folders` off `main`, one conventional commit per build plan step (each passes typecheck, lint and the mobile Jest suite). The uncommitted `docs/scope/scope.md` change, `docs/specs/0040-mobile-feature-folders/` and this plan go in the first commit. I won't push or open the PR until you say so, and I'll ask about a version bump before any merge.
6. **Root `AGENTS.md` is left to `/sync`**, as the spec's follow up says. I rewrite `apps/mobile/AGENTS.md`'s Files section and write the 8 feature `AGENTS.md` and `CLAUDE.md` files (AC-9).

## Expected files

- Moved with `git mv` (about 200): every row of the spec's folder map, into `src/features/{account,auth,catalog,search,cards,library,titles,tracking}/`, `src/ui/` and `src/lib/` (`session-notice.test.tsx`).
- Added: `src/features/auth/{sign-in,sign-up,forgot-password,reset-password}-screen.tsx` (bodies out of the routes), `src/layer-boundary.test.ts`, `src/features/*/AGENTS.md` and `CLAUDE.md` (16 files).
- Edited: the four auth routes, every route file's imports, `src/lib/query-client.ts` (`CATALOG_QUERY_ROOT`), `src/ui/theme/ui-boundary.test.ts`, `src/ui/theme/token-vars.test.ts`, `jest.setup.ts` and `src/global.css` (comments), `apps/mobile/AGENTS.md`, `docs/scope/scope.md` (milestone ticks), spec 0040's status line.
- Removed (empty after the move): `src/components/`, `src/screens/`, `src/theme/`, `src/__tests__/`.

## Requirements

AC-1 to AC-9 of spec 0040, unchanged.

## Security considerations

No change. No request, token, storage key or query key moves or changes value. `CATALOG_QUERY_ROOT` keeps `"catalog"`, so public catalog queries stay outside the private `"me"` root that sign out wipes (root `AGENTS.md` section 11). The new test reads only source files.

## Acceptance criteria

AC-1 to AC-9 of spec 0040.

## Automated checks

After every commit: `pnpm typecheck`, `pnpm lint`, `pnpm --filter @bestats/mobile test`. At the end from the repo root: `pnpm typecheck`, `pnpm lint`, `pnpm test`. By hand once: plant `import { useToast } from "@/ui/toast"` in `lib/env.ts` and `@/lib/api` in a leaf route, see `layer-boundary.test.ts` fail; plant `@expo/ui` in `features/catalog/home-screen.tsx`, see `ui-boundary.test.ts` fail; remove all three. `pnpm build` is not needed (no server, route config or dependency change).

## Manual test steps

You can run these once the branch is built:

1. `pnpm dev:docker` for the local server, then `cd apps/mobile && npx expo start --clear` (Metro caches old paths) and open the iOS simulator.
2. Home: switch Shows, Movies and Games; open a catalog list.
3. Open a movie, mark it watched, tap Undo.
4. Open a show, then a season.
5. Search with a filter set, open a result, come back: filters stay.
6. Library: long press a card, see its menu.
7. Account: sign out, sign in again, open About (both logos show).
8. `ls apps/mobile/src` shows only `app features ui lib test-utils global.css layer-boundary.test.ts`; `git log --follow apps/mobile/src/features/titles/title-header.tsx` shows its old history.
