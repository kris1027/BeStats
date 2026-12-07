# 0040. Feature folders in the mobile app: rationale

The build spec is [index.md](index.md). This file is the decision record.

## Context

The Expo app in `apps/mobile/src/` has 229 files sorted by kind: `components/` (87), `lib/` (74), `screens/` (15), `theme/` (9), `__tests__/` (18) and the routes in `app/` (18). One feature is spread across all of them. The library tab, for example, lives in `screens/library-screen.tsx`, `components/library-card.tsx`, `lib/library.ts`, `lib/library-card.ts`, `lib/library-actions.ts` and three files in `__tests__/`. `components/native/` alone holds 45 files that mix shared controls (the platform button) with views only one screen uses (the season episode list).

The layering is also leaking. `lib/open-link.ts` imports the toast from `components/`, and `lib/query-client.ts` imports a constant from `lib/catalog.ts`, so the folder that should hold plumbing already depends on UI and on one area. Nothing checks the direction of imports today, except `ui-boundary.test.ts`, which guards which folder may import `expo-blur`, `@expo/ui`, `expo-glass-effect` and `expo-haptics`.

`apps/mobile/AGENTS.md` has grown to 46KB, mostly one Files section listing every file's rules. Every agent task in the app loads all of it.

Scope row M6 asks for this to change with files only moving: no behaviour change, typecheck, lint and Jest green, and the docs describing the new layout. The next scope rows (M7 FlashList, M9 large screens split into sections, M10 route error boundaries) all add files to the app, so the folder shape should settle first.

## Options considered

### Option 1: Keep the type folders, tidy inside them

Leave `components/`, `lib/`, `screens/`; split `components/native/` into shared and per screen subfolders, fix the two leaking imports, and add a layer test.

**Pros**:
- The smallest diff; no open branch has to rebase.
- Every path an agent or older spec knows still works.

**Cons**:
- A feature still spans five folders, which is the actual pain.
- The 46KB `AGENTS.md` has no natural place to split.

### Option 2: Feature folders, a `ui/` design system, a thin `lib/` (chosen)

`src/features/<area>/` per area, flat, with a `native/` subfolder for that area's SwiftUI and Compose views; `src/ui/` for the design system (glass, shared native controls, theme, text, toast); `src/lib/` for app wide plumbing (API client, query client, session, Supabase, env). A Jest test enforces one way layers.

**Pros**:
- One area, one folder; tests and native views travel with their code.
- `ui/` becomes a real design system boundary that knows nothing about tracking.
- Each feature folder gets its own short `AGENTS.md`.

**Cons**:
- About 200 moved files and nearly every import touched in one PR.
- Areas such as cards and tracking are shared by four features, so placement needs judgment.

### Option 3: Feature folders split by media type

`features/movies/`, `features/shows/`, `features/games/` mirroring the routes, plus a shared `features/titles/` for the header, extras, gate and states.

**Pros**:
- Mirrors the route tree; a games change looks only in `games/`.

**Cons**:
- The title pages share most of their code, so `titles/` would still hold most files and the media folders would hold one or two screens each, importing siblings constantly.
- Tracking writes and cards cut across media types anyway.

### Option 4: Feature folders with typed subfolders and barrels

Option 2, but each feature has `screens/`, `components/`, `hooks/`, `api/` and an `index.ts` public surface.

**Pros**:
- A uniform shape and an explicit public API per feature.

**Cons**:
- Brings sorting by file type back one level down, with most subfolders holding one or two files.
- Barrels make Metro load every export a feature lists and slow startup; the project's `react-native-best-practices` skill says to import directly. They also make `jest.mock` paths harder to aim.

## Rationale

The pain is that one area of the app is scattered, and only Option 2 and its variants fix that. Among them, the area boundaries come from the import graph rather than from the route tree: the movie, show, season and game pages share title header, extras, tracking gate and title states, so one `titles/` folder (Option 2) holds them with far fewer imports between siblings than Option 3. Cards and tracking writes are used by Home, Search, title pages and Library alike, so they become their own areas instead of being forced into one consumer.

Flat folders and direct imports (rejecting Option 4) keep the move mechanical: file names already say what they are (`library-screen.tsx`, `library.ts`), barrels cost startup time on Hermes, and the existing `@/` alias works unchanged. The feature `native/` subfolders keep the native boundary as strict as today: the rule widens from one folder to `ui/native/` plus `features/*/native/`, and still no screen imports SwiftUI directly.

The layer test is the part that makes the shape last. It checks only the four rules that matter (lib, ui, features, leaf routes), not a graph between features, because a graph would need editing on every new import and the engineer chose to let features use each other freely. Two existing leaks are fixed in the move itself (the toast moves `open-link` into `ui/`; the catalog query root joins the private root in `query-client.ts`), since the test cannot pass otherwise.

The engineer chose to split `apps/mobile/AGENTS.md` into per feature files in the same PR rather than leave it to a later sync. That raises the diff but means the docs and the folders change together, and agents immediately load a short file for the area they touch.

### Evidence: import graph (2026-12-05)

The map in `index.md` comes from every `@/` and relative import in `apps/mobile/src/`. The placements that are not obvious from the file name:

| File | Imported by | Placed in |
|---|---|---|
| `components/native/card-menu` | `card-link` (cards), `season-screen` (titles) | `features/cards/native/` |
| `components/native/native-form` | four auth routes, change password, delete account | `ui/native/` |
| `components/native/grouped-rows` | about form, account form | `features/account/native/` |
| `components/native/segments` | media switch (catalog), library screen | `ui/native/` |
| `components/grid-layout` | poster grid, skeleton (ui), library screen | `ui/` |
| `components/form-alert` | auth routes, account screens | `ui/` |
| `lib/library-actions` | card action button, poster card, library card and screen | `features/cards/` |
| `lib/page-results` | search results, catalog list, search screen | `features/catalog/` |
| `lib/community-rating` | glass pill (ui), landing section, card face, season screen | `lib/` |
| `lib/media-type` | root layout, home, library, search, media switch | `features/catalog/` |
| `lib/open-link` | title extras, about screen; imports the toast | `ui/` |
| `lib/haptics` | tracking only | `features/tracking/` |

Checked by hand: no other `lib/` file imports `components/`; the only same name clash after the move is `library-card.tsx` and `library-card.ts` in `features/library/`; `package.json`, `app.json`, `app.config.ts`, `metro.config.js` and `eas.json` reference no moved path (only `test-utils/`, which stays).
