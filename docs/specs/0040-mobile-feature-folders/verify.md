# Verify: Feature folders in the mobile app · spec 0040 · updated 2026-12-07
_Steps derived from spec 0040 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [x] `pnpm dev:docker`, then `cd apps/mobile && npx expo start --dev-client --clear` and open the app on the iOS simulator → the app loads Home with no red screen → AC-8
- [x] Home: switch Shows, Movies, Games; open See all on a row → each list loads → AC-8
- [x] Open a released, unmarked movie; Mark watched, pick a score, Done; Mark watched again → an Undo toast shows; tap Undo → Watched and the score return; clear it again → AC-8
- [x] Open a show, then a season → the season header and native episode list draw → AC-8
- [x] Search: type a title, open Filters, switch a genre on (tap the switch, not the label), Done → the count reads "N matches in TMDB results…"; Clear filters → AC-8
- [x] Library: long press a card → the preview and its menu open → AC-8
- [x] Account: sign out, sign in again → the Account form returns signed in → AC-8
- [x] Account → About → the icon key, the TMDB logo and the IGDB logo all draw (the logos' `require` paths moved a level deeper) → AC-8

## Commands
- [x] `ls apps/mobile/src` → exactly `app features global.css layer-boundary.test.ts lib test-utils ui` → AC-1
- [x] `git log --follow --oneline apps/mobile/src/features/titles/title-header.tsx` → shows commits from before the move → AC-2
- [x] `git diff -M main -- apps/mobile/src` → moved files change only in import specifiers, `jest.mock` paths, path comments and the spec's *Allowed edits* → AC-2
- [x] `CATALOG_QUERY_ROOT` is exported from `apps/mobile/src/lib/query-client.ts` with the value `"catalog"`, and no file in `lib/` imports `features/` → AC-2, security model
- [x] Plant `import { apiRequest } from "@/lib/api";` in a leaf route → `layer-boundary.test.ts` fails naming the route; remove it → AC-3, AC-4
- [x] Plant `import { useToast } from "@/ui/toast";` in `lib/env.ts` → `layer-boundary.test.ts` fails naming `lib/env.ts → @/ui/toast`; remove it → AC-4
- [x] Plant `import { Host } from "@expo/ui/swift-ui";` in `features/catalog/home-screen.tsx` → `ui-boundary.test.ts` fails; remove it → AC-5
- [x] Plant `import { createApiMock } from "@/test-utils/title-harness";` in `features/catalog/home-screen.tsx` → `layer-boundary.test.ts` fails naming the import; remove it → AC-4
- [x] Plant `import x from "./native/card-menu";` in `features/cards/poster-card.tsx` → the relative import test fails; remove it → AC-7
- [x] `find apps/mobile/src/features apps/mobile/src/ui -name "index.ts*"` → only `ui/icons/index.ts` → AC-6
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test` from the repo root → all pass; mobile Jest: 73 suites, 575 tests (558 on `main`, plus 16 in `layer-boundary.test.ts` and 1 query root check in `lib/query-client.test.ts`) → AC-8
- [x] `ls apps/mobile/src/features/*/AGENTS.md apps/mobile/src/features/*/CLAUDE.md` → 8 of each; `grep -nE "src/(components|screens|theme)/|components/native/" apps/mobile/AGENTS.md` → nothing → AC-9

## Acceptance-criteria coverage
- AC-1: `ls` step · AC-2: `git log --follow`, the diff review, `CATALOG_QUERY_ROOT` · AC-3: leaf route plant · AC-4: both layer plants · AC-5: native plant · AC-6: barrel `find` · AC-7: relative plant · AC-8: root checks, Jest count, every UI step · AC-9: docs step
