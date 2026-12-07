# 0040. Feature folders in the mobile app

**Date**: 2026-12-05
**Status**: Accepted

## Summary

The mobile app's `src/` is sorted by file type today (`components/`, `lib/`, `screens/`, `theme/`, `__tests__/`), so one feature such as the library is spread over five folders. This spec moves every file into a folder per feature (`src/features/<area>/`), a shared design system (`src/ui/`) and a small cross cutting core (`src/lib/`), with routes kept thin in `src/app/`. Files only move and imports change: the app behaves exactly as before. A new Jest test keeps the layers one way (`lib` never imports `ui` or a feature, `ui` never imports a feature), and each feature gets a short `AGENTS.md`.

## Requirements

**User stories**:
- As the developer, I want each feature's screens, components, hooks, API calls and tests in one folder, so that I change one area without hunting through five folders.
- As an AI agent working in the app, I want a short `AGENTS.md` in the feature folder I touch, so that I load only that area's rules.
- As the owner, I want the move to change no behaviour, so that the app I test after the PR is the app I had before it.

**Acceptance criteria**:
- **AC-1**: `apps/mobile/src/` holds exactly `app/`, `features/`, `ui/`, `lib/`, `test-utils/`, `global.css` and `layer-boundary.test.ts`. `components/`, `screens/`, `theme/` and `__tests__/` no longer exist.
- **AC-2**: Every file sits at the path the folder map below gives it, moved with `git mv` so `git log --follow` keeps its history. The four auth screens are the one exception: their bodies leave route files that stay, so git records them as new files, and their history before the move lives under `src/app/` (`git log -- apps/mobile/src/app/sign-in.tsx`). Its content changes only in import specifiers, `jest.mock` paths, comments that cite a moved path, and the named exceptions in *Allowed edits* below.
- **AC-3**: Every route file in `src/app/` other than `_layout.tsx` files and `+native-intent.tsx` imports only from `@/features/**`, `@bestats/core/**`, `expo-router` and `react`. It keeps its default export and any route option exports, and renders one feature screen.
- **AC-4**: A new Jest test, `src/layer-boundary.test.ts`, fails when a file in `lib/` imports from `ui/`, `features/` or `app/`; when a file in `ui/` imports from `features/` or `app/`; when a file in `features/` imports from `app/`; or when a route file breaks AC-3; and when non test code anywhere imports `test-utils/`. It also locks AC-1's tree, the flat feature folders and the AC-9 context files (each feature's `AGENTS.md` and `CLAUDE.md`, and the feature list in `apps/mobile/AGENTS.md` and the root `AGENTS.md`). Like `ui-boundary.test.ts`, it skips `*.test.ts` and `*.test.tsx` files, since tests mount routes and screens on purpose (`password-reset.test.tsx` imports `@/app/sign-in`). It passes on the moved tree, and a planted bad import makes it fail (checked once by hand, then removed).
- **AC-5**: `ui/theme/ui-boundary.test.ts` keeps every rule it has today on the new paths: only `ui/glass/` imports `expo-blur`; only `ui/native/` and `features/*/native/` import `@expo/ui` and `expo-glass-effect` (matcher `/^(ui|features\/[^/]+)\/native\//`); only `features/tracking/haptics.ts` imports `expo-haptics`; only `ui/text.tsx` imports `Text` and `TextInput` from `react-native`; only `ui/icons/` imports `lucide-react-native`.
- **AC-6**: No feature or `ui/` folder gains an `index.ts` barrel (a file that only re-exports others). Imports point at the file (`@/features/titles/title-header`). `ui/icons/index.ts` stays the one barrel.
- **AC-7**: Imports between folders use the `@/` alias; a relative import (`./x`) appears only between files in the same folder.
- **AC-8**: No behaviour change: `pnpm typecheck`, `pnpm lint` and `pnpm test` pass from the repo root; every test that ran on `main` before the move still runs and passes, so the mobile Jest count is `main`'s baseline plus only the new guard tests (AC-4's `layer-boundary.test.ts` and the query root check in `lib/query-client.test.ts`); and the smoke path in *Critical test scenarios* behaves as before on the iOS simulator.
- **AC-9**: `apps/mobile/AGENTS.md` describes the new layout (its Files section rewritten around the folder map, every fact kept, every path updated), and each of the 8 feature folders has an `AGENTS.md` holding that area's rules moved out of the big file, plus a `CLAUDE.md` pointer (`@AGENTS.md`) like the repo's other nested context files.

## Decision

**Chosen option**: Option 2: feature folders with a design system layer and a thin `lib/` (reasoning in [rationale.md](rationale.md)).

Group the app by feature: eight flat folders under `src/features/`, shared design system code in `src/ui/`, and only app wide plumbing in `src/lib/`, enforced by a one way layer test.

**Implementation skills**: `expo-router` (`expo/skills`, `.agents/skills/expo-router/`): routes stay in `src/app/` and non route code stays out of it · `react-native-best-practices` (`.agents/skills/react-native-best-practices/`): direct imports, no barrels · `react-native-testing` (`.agents/skills/react-native-testing/`): the moved screen tests keep `renderRouter` and RNTL v14.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

### Layers and import rules

```
app/        routes only            may import: features, core, expo-router, react (leaf routes)
                                               anything (_layout.tsx, +native-intent.tsx)
features/   one folder per area    may import: other features, ui, lib, core
ui/         design system          may import: lib, core
lib/        app wide plumbing      may import: core only (plus packages)
test-utils/ test helpers           may import: anything
```

Features may import each other directly (titles uses cards and tracking, auth uses account). There is no declared graph between features; the layer test checks only the four rules above.

Inside a feature the folder is flat. A `native/` subfolder holds that feature's SwiftUI and Compose views (the files with `.android.tsx` twins and their `-props.ts`). Tests sit beside the file they cover.

### The folder map

Every path is under `apps/mobile/src/`. "Tests" lists the test files that move with the folder; a test in `__tests__/` moves to the feature of the screen it mounts. Files not listed in any table do not move.

#### `app/` (routes, stays)

All 18 files in `app/` (15 routes, 2 layouts and `+native-intent.tsx`) stay where they are. Their imports change from `@/screens/...` to the feature screens. The four auth routes change shape (AC-3):

| Route | Body moves to |
|---|---|
| `app/sign-in.tsx` | `features/auth/sign-in-screen.tsx` (`SignInScreen`) |
| `app/sign-up.tsx` | `features/auth/sign-up-screen.tsx` (`SignUpScreen`) |
| `app/forgot-password.tsx` | `features/auth/forgot-password-screen.tsx` (`ForgotPasswordScreen`) |
| `app/reset-password/app.tsx` | `features/auth/reset-password-screen.tsx` (`ResetPasswordScreen`) |

Each route keeps `export default function <Name>Route()` returning the screen, as the tab routes already do. Any other export the route has (route options) stays in the route file.

#### `features/account/`

| From | To |
|---|---|
| `screens/account-screen.tsx` | `features/account/account-screen.tsx` |
| `screens/about-screen.tsx` (+ test) | `features/account/about-screen.tsx` |
| `screens/change-password-screen.tsx` | `features/account/change-password-screen.tsx` |
| `screens/delete-account-screen.tsx` | `features/account/delete-account-screen.tsx` |
| `lib/account.ts` | `features/account/account.ts` |
| `lib/password.ts` (+ test) | `features/account/password.ts` |
| `components/icon-key.tsx` | `features/account/icon-key.tsx` |
| `components/native/about-form.tsx`, `.android.tsx`, `about-form-props.ts` | `features/account/native/` |
| `components/native/account-form.tsx`, `.android.tsx`, `account-form-model.ts` | `features/account/native/` |
| `components/native/grouped-rows.tsx`, `.android.tsx`, `grouped-rows-props.ts` | `features/account/native/` |
| Tests | `__tests__/account-screens.test.tsx`, `__tests__/change-password.test.tsx` |

#### `features/auth/`

| From | To |
|---|---|
| bodies of the four auth routes | `features/auth/*-screen.tsx` (table above) |
| `lib/auth-errors.ts` (+ test) | `features/auth/auth-errors.ts` |
| Tests | `__tests__/password-reset.test.tsx` |

#### `features/catalog/` (Home and the catalog lists)

| From | To |
|---|---|
| `screens/home-screen.tsx` | `features/catalog/home-screen.tsx` |
| `screens/catalog-list-screen.tsx` | `features/catalog/catalog-list-screen.tsx` |
| `components/landing-section.tsx` (+ test) | `features/catalog/landing-section.tsx` |
| `components/dated-card.ts` (+ test) | `features/catalog/dated-card.ts` |
| `components/media-switch.tsx` (+ test) | `features/catalog/media-switch.tsx` |
| `components/media-options.ts` | `features/catalog/media-options.ts` |
| `lib/media-type.tsx` (+ test) | `features/catalog/media-type.tsx` |
| `lib/catalog.ts` (+ test) | `features/catalog/catalog.ts` |
| `lib/page-results.ts` (+ test) | `features/catalog/page-results.ts` |
| Tests | `__tests__/catalog-screens.test.tsx` |

#### `features/search/`

| From | To |
|---|---|
| `screens/search-screen.tsx` | `features/search/search-screen.tsx` |
| `components/filters-sheet.tsx` (+ test) | `features/search/filters-sheet.tsx` |
| `lib/search-results.ts` (+ test) | `features/search/search-results.ts` |
| `components/native/filters-sheet.tsx`, `.android.tsx` | `features/search/native/` |
| `components/native/filters-model.ts`, `filters-platform-rows.ts`, `filters-platforms.test.tsx` | `features/search/native/` |
| Tests | `__tests__/search-field.test.tsx` |

#### `features/cards/` (poster cards everywhere: Home, lists, Search, More like this, Library)

| From | To |
|---|---|
| `components/poster-card.tsx` | `features/cards/poster-card.tsx` |
| `components/poster-grid.tsx` | `features/cards/poster-grid.tsx` |
| `components/card-overlay.tsx` | `features/cards/card-overlay.tsx` |
| `components/card-link.tsx` | `features/cards/card-link.tsx` |
| `components/card-menus.ts` | `features/cards/card-menus.ts` |
| `components/card-action-button.tsx` | `features/cards/card-action-button.tsx` |
| `lib/card-face.ts` (+ test) | `features/cards/card-face.ts` |
| `lib/card-states.ts` (+ test) | `features/cards/card-states.ts` |
| `lib/catalog-card-actions.ts` (+ test) | `features/cards/catalog-card-actions.ts` |
| `lib/library-actions.ts` | `features/cards/library-actions.ts` |
| `components/native/card-menu.tsx`, `.android.tsx`, `card-menu-props.ts` | `features/cards/native/` |
| Tests | `__tests__/poster-card-actions.test.tsx` |

#### `features/library/`

| From | To |
|---|---|
| `screens/library-screen.tsx` | `features/library/library-screen.tsx` |
| `components/library-card.tsx` | `features/library/library-card.tsx` |
| `lib/library-card.ts` | `features/library/library-card-view.ts` (renamed, see *Allowed edits*) |
| `lib/library.ts` (+ `library.test.tsx`) | `features/library/library.ts` |
| Tests | `__tests__/library-actions.test.tsx`, `__tests__/library-card-menu.test.tsx`, `__tests__/library-screen.test.tsx` |

#### `features/titles/` (movie, show, season, game and screenshots pages)

| From | To |
|---|---|
| `screens/movie-screen.tsx`, `show-screen.tsx`, `season-screen.tsx`, `game-screen.tsx`, `screenshots-screen.tsx` | `features/titles/` |
| `screens/title-states.tsx` | `features/titles/title-states.tsx` |
| `components/title-header.tsx` (+ test), `detail-header.tsx` (+ test), `title-details.tsx`, `title-extras.tsx` | `features/titles/` |
| `components/cast-row.tsx`, `screenshot-row.tsx`, `episode-row.tsx`, `swipe-row.tsx`, `season-nav.tsx`, `rating-line.tsx` | `features/titles/` |
| `components/tracking-gate.tsx` (+ test) | `features/titles/tracking-gate.tsx` |
| `components/native/episode-list.tsx`, `.android.tsx`, `episode-list-props.ts` | `features/titles/native/` |
| `components/native/season-rows.tsx`, `.android.tsx`, `season-rows-props.ts` | `features/titles/native/` |
| `components/native/score-sheet.tsx`, `.android.tsx`, `score-sheet-props.ts` | `features/titles/native/` |
| Tests | `__tests__/game-tracking.test.tsx`, `movie-screen.test.tsx`, `season-android.test.tsx`, `show-tracking.test.tsx`, `title-extras.test.tsx`, `title-screens.test.tsx` |

#### `features/tracking/` (every tracking write; no screens)

| From | To |
|---|---|
| `lib/tracking.ts` (+ `tracking.test.tsx`) | `features/tracking/tracking.ts` |
| `lib/title-writes.ts` (+ test) | `features/tracking/title-writes.ts` |
| `lib/movies.ts`, `shows.ts`, `games.ts` (+ tests) | `features/tracking/` |
| `lib/haptics.ts` (+ test) | `features/tracking/haptics.ts` |

#### `ui/` (the design system)

| From | To |
|---|---|
| `components/glass/` (`plate`, `rim`, `use-frosted`, tests) | `ui/glass/` |
| `components/icons/` (`index.ts`, `tracking-icons.tsx`) | `ui/icons/` |
| `components/native/platform-button.tsx`, `.android.tsx`, `platform-button-props.ts`, test | `ui/native/` |
| `components/native/native-form.tsx`, `.android.tsx`, `native-form-model.ts`, test | `ui/native/` |
| `components/native/state-panel.tsx`, `.android.tsx`, `state-panel-props.ts` | `ui/native/` |
| `components/native/segments.tsx`, `.android.tsx`, `segment-options.ts` | `ui/native/` |
| `components/native/liquid-surface.tsx` (+ test), `decorative-icon.tsx`, `system-glass.ts`, `native-copy.ts` | `ui/native/` |
| `theme/` (`token-vars`, `stack-options`, `pill`, `font-scale`, their tests, `ui-boundary.test.ts`) | `ui/theme/` |
| `components/text.tsx` | `ui/text.tsx` |
| `components/toast.tsx` | `ui/toast.tsx` (+ `__tests__/toast.test.tsx` as `ui/toast.test.tsx`) |
| `components/skeleton.tsx` (+ test) | `ui/skeleton.tsx` |
| `components/centered-state.tsx` (+ `state-panel.test.tsx`) | `ui/centered-state.tsx` |
| `components/glass-panel.tsx`, `glass-pill.tsx` (+ test) | `ui/` |
| `components/notice.tsx`, `page-background.tsx`, `pinned-bar.tsx` | `ui/` |
| `components/offline-banner.tsx` (+ test) | `ui/offline-banner.tsx` |
| `components/launch-overlay.tsx` | `ui/launch-overlay.tsx` (+ `__tests__/launch-overlay.test.tsx`) |
| `components/grid-layout.ts` | `ui/grid-layout.ts` |
| `components/form-alert.ts` | `ui/form-alert.ts` |
| `lib/open-link.ts` (+ test) | `ui/open-link.ts` (it shows a toast, so it cannot stay in `lib/`) |

#### `lib/` (stays, app wide plumbing only)

`accessibility-flag`, `api`, `community-rating`, `env`, `images`, `offline`, `query-client`, `reduce-motion`, `reduce-transparency`, `session`, `session-storage`, `supabase`, `web-crypto` and their tests stay. These app level config tests also stay, since they check config files and not a feature: `brand-assets.test.ts`, `legal-logos.test.ts`, `native-intent.test.ts`, `session-wipe.test.tsx`. `__tests__/session-notice.test.tsx` mounts the root layout and moves to `lib/session-notice.test.tsx` beside `session.tsx`.

#### `test-utils/`, `global.css`

Stay where they are.

### Allowed edits beyond import paths

These are the only content changes, each needed for the move itself:

1. **`CATALOG_QUERY_ROOT` moves** from `lib/catalog.ts` into `lib/query-client.ts`, beside `PRIVATE_QUERY_ROOT`, with the same value `"catalog"`. `features/catalog/catalog.ts` imports it from there. Without this `lib/` would import a feature.
2. **`lib/library-card.ts` becomes `features/library/library-card-view.ts`**, because `components/library-card.tsx` lands in the same folder and two files named `library-card` with different extensions make `@/features/library/library-card` ambiguous. Its export (`libraryCardView`) keeps its name.
3. **The four auth route bodies move** into `features/auth/` unchanged; the route keeps a one line default export.
4. **Tests that resolve paths from their own file** get the new depth: `ui/theme/ui-boundary.test.ts` (`SRC` becomes `join(__dirname, "..", "..")`) and `ui/theme/token-vars.test.ts` (`global.css` two folders up). Every path `ui-boundary.test.ts` names changes to AC-5's: `components/glass/` to `ui/glass/`, `components/native/` to the native matcher, `lib/haptics.ts` to `features/tracking/haptics.ts`, `components/text.tsx` to `ui/text.tsx`, `components/icons/` to `ui/icons/`. The tests that stay in `lib/` (`brand-assets`, `legal-logos`, `native-intent`, `session-notice`) keep their depth, so their `../../` paths still resolve.
5. **Comments that cite a moved path** are updated to the new path, in code and in `jest.setup.ts` (which cites `src/components/swipe-row.tsx`). `package.json`'s `moduleNameMapper` path to `src/test-utils/reanimated-mock.ts` is unchanged, since `test-utils/` stays.
6. **Relative imports** between files that end up in different folders become `@/` imports (AC-7). This covers every form, not only `import ... from`: `jest.mock("./api")`, `jest.requireActual("./api")`, `require("./x")` and `typeof import("./x")` (the tests for `catalog`, `games`, `movies`, `shows`, `library`, `password` and `tracking` use them), and `../glass-pill` in `liquid-surface.test.tsx`. Feature `native/` views that import `./native-copy` or `./system-glass` switch to `@/ui/native/...`.
7. **Asset requires get the new depth**: `about-screen.tsx` loads `require("../../assets/legal/tmdb-logo.svg")` and the IGDB logo; in `features/account/` they become `../../../assets/legal/...`. A codemod that rewrites only `@/` and `./` paths misses these, so check every `require("../` in a moved file by hand.
8. **The `library-card` rename** reaches its importers, including `__tests__/library-screen.test.tsx` (`@/lib/library-card` becomes `@/features/library/library-card-view`).

Specs under `docs/specs/` and plans at `v0.0.105` keep their old paths: they record history.

### Value sourcing

| Action | Value produced | Source |
|---|---|---|
| Place a file | its new path | the folder map above |
| Layer test | which folder a file belongs to | its path under `src/` (first segment) |
| Layer test | which folder an import points at | the `@/` specifier, or a relative specifier resolved against the importing file |
| Layer test | whether a file is a leaf route | under `app/`, and its name is not `_layout.tsx` or `+native-intent.tsx` |
| AC-8 test count | the baseline number, plus the new guard tests | `pnpm --filter @bestats/mobile test` on `main` before the first move commit, written in the PR body |

### Key invariants

- `lib/` → nothing app side; `ui/` → `lib/`; `features/` → `ui/`, `lib/`, other features; leaf routes → features only (plus core, `expo-router`, `react`).
- One folder per feature, flat, with at most one `native/` subfolder. No `index.ts` barrels.
- No runtime value, query key, copy or style changes, and no existing test assertion changes. New guard assertions (AC-4, and the check that `CATALOG_QUERY_ROOT` keeps `"catalog"`) are allowed.

### Security model

No change. The move touches no request, token, storage key or query key. `CATALOG_QUERY_ROOT` keeps its value, so public catalog queries stay outside the private `"me"` root that sign out wipes (root `AGENTS.md` section 11).

### Configuration required

None. `tsconfig.json`'s `@/*` alias already maps to `./src/*`.

### Feature `AGENTS.md` files (AC-9)

Each of `features/{account,auth,catalog,search,cards,library,titles,tracking}/` gets:

- `AGENTS.md`: one line saying what the area owns, its files, then the rules from `apps/mobile/AGENTS.md` that concern only this area, moved (not copied) with paths updated. Rules that span areas stay in `apps/mobile/AGENTS.md`.
- `CLAUDE.md`: the same pointer the repo's other nested folders use (`@AGENTS.md`).

`apps/mobile/AGENTS.md` keeps the app wide sections under their current headings (Commands, Navigation & Routing, Building with EAS, Rules, BeStats rules, Styling, Tests, Agent skills), because comments in core and the server cite them by name, and replaces its Files section with the layer table, the import rules and one line per feature linking its `AGENTS.md`. Its `ui/` and `lib/` facts stay in it, since those folders get no `AGENTS.md` of their own.

### Critical test scenarios

- Happy path, structure: `ls apps/mobile/src` shows only the AC-1 entries; `git log --follow` on a moved file (`features/titles/title-header.tsx`) shows its old history. Verifies **AC-1**, **AC-2**.
- Happy path, behaviour: on the iOS simulator, open Home, switch Shows/Movies/Games, open a movie, mark it watched and Undo, open a show and a season, search with a filter, open Library and long press a card, sign out and sign in, open About. Each behaves as on `main`. Verifies **AC-8**.
- Failure case, layer test: plant `import { useToast } from "@/ui/toast"` in `lib/env.ts`; `layer-boundary.test.ts` fails naming the file; remove it. Plant `@/lib/api` in a leaf route; it fails. Verifies **AC-4**, **AC-3**.
- Failure case, native boundary: plant an `@expo/ui` import in `features/catalog/home-screen.tsx`; `ui-boundary.test.ts` fails. Verifies **AC-5**.
- Regression: mobile Jest test count equals the `main` baseline plus the new guard tests. Verifies **AC-8**.
- Docs: each feature folder has `AGENTS.md` and `CLAUDE.md`; no path in `apps/mobile/AGENTS.md` points at a removed folder (`grep -n "components/\|screens/\|src/theme/" apps/mobile/AGENTS.md` returns only historical citations, if any). Verifies **AC-9**.

## Build plan

One PR on `feat/mobile-feature-folders`. Tracer Bullet here means: put the layers in place, then move one small feature end to end as the thin thread, then the rest one feature per commit. Every commit passes `pnpm typecheck`, `pnpm lint` and the mobile Jest suite, so the history bisects. Use `git mv` for every move, and a throwaway codemod (in your scratchpad, never committed) that rewrites `@/` specifiers and `jest.mock` paths from the map.

1. Record the baseline: mobile Jest test count on `main`. Satisfies **AC-8**.
2. `refactor(mobile): move the design system into src/ui` : `components/glass`, `icons`, the shared `native/` files, `theme/` and the shared components and `open-link` into `ui/`; update `ui-boundary.test.ts` and `token-vars.test.ts` paths and rules. Satisfies **AC-2**, **AC-5**, **AC-7**.
3. `refactor(mobile): keep only app wide code in src/lib` : move `CATALOG_QUERY_ROOT` into `query-client.ts`. Satisfies **AC-2**.
4. `refactor(mobile): move account into a feature folder` : the thin thread; account screens, `account.ts`, `password.ts`, its native views and tests. Run the app once here to prove the pattern works on the simulator. Satisfies **AC-2**, **AC-3**, **AC-8**.
5. `refactor(mobile): move auth into a feature folder` : the four auth bodies out of `app/`, `auth-errors`, `password-reset.test.tsx`. Satisfies **AC-2**, **AC-3**.
6. `refactor(mobile): move tracking writes into a feature folder`. Satisfies **AC-2**.
7. `refactor(mobile): move cards into a feature folder`. Satisfies **AC-2**.
8. `refactor(mobile): move catalog and search into feature folders` (two commits). Satisfies **AC-2**, **AC-3**.
9. `refactor(mobile): move library into a feature folder` (with the `library-card-view.ts` rename). Satisfies **AC-2**.
10. `refactor(mobile): move title pages into a feature folder`; then delete the empty `components/`, `screens/`, `__tests__/` and move `session-notice.test.tsx` to `lib/`. Satisfies **AC-1**, **AC-2**, **AC-3**.
11. `test(mobile): enforce one way layers` : add `src/layer-boundary.test.ts`; plant and remove the two bad imports by hand. Satisfies **AC-4**, **AC-6**, **AC-7**.
12. `docs(mobile): describe the feature folders` : rewrite `apps/mobile/AGENTS.md`'s Files section, add the 8 feature `AGENTS.md` and `CLAUDE.md` files. Satisfies **AC-9**.
13. Final checks from the repo root: `pnpm typecheck`, `pnpm lint`, `pnpm test`; `npx expo start --clear` (Metro caches old paths) and run the smoke path on the iOS simulator. Satisfies **AC-8**.

## Consequences

**Positive**:
- One feature's code, native views and tests live in one folder; a change to the library touches `features/library/` and rarely more.
- The layer test makes the shape hold without review: `lib/` cannot grow a toast again, `ui/` cannot learn about tracking.
- Agents load a short feature `AGENTS.md` instead of a 46KB file for every task.

**Negative / tradeoffs**:
- A large diff (about 200 moved files) that touches nearly every import; any open branch on the app conflicts and has to rebase. Land it while no other app branch is open.
- `features/cards/` and `features/tracking/` are used by four features each, so "feature" means "area" here, not "screen". New code needs judgment about which folder owns it.
- Features may import each other freely, and one cycle between features already exists and is accepted: library → cards (`library-card.tsx` uses `library-actions.ts`), cards → tracking (`card-states.ts` uses `tracking.ts`), tracking → library (`tracking.ts` invalidates `libraryKeys` in `library.ts`). No file imports itself back, so nothing breaks at runtime. `library.ts` stays in `features/library/` because it also holds the Library tab's read (`useLibraryPage`). The layer test does not check cycles between features.
- Splitting `apps/mobile/AGENTS.md` into 9 files is more doc churn in the same PR, and a rule now has one right file to live in.

**Neutral**:
- Metro must start with `--clear` once after the move.
- Older specs keep citing the old paths; `git log --follow` connects them.

## Follow-up

- [x] Root `AGENTS.md`, Context files: add one line pointing at the feature `AGENTS.md` files (left to `/sync`, which owns root context).
- [ ] M9 (large screens split into sections) will add files inside `features/titles/` and `features/library/`; it should follow this map.
