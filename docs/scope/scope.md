# Scope: BeStats

BeStats is a mobile app (iOS and Android, built with Expo) for tracking the movies, shows and games you watch and play: planned and watched marks, episode progress, game statuses and 1 to 10 ratings. A small server answers the app's `/api/v1` and hosts three web pages (a home page pointing at the app, the Privacy Policy and the Terms).

**Build approach:** Tracer Bullet (each feature lands end to end and leaves the app working).
**Workflow:** Beta (after `/develop`, run `/check verify` on the simulator, then `/test`). `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build. Any feature can carry its own tag (e.g. `· GA`) to do more or less.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit. You decide when a feature is `done`._

_2026-12-01: this file replaces the web scope. BeStats turned mobile first: the web app's pages, components, tests, skills and docs go, and the work below makes the Expo app the product. The old movie and TV scope (features 1 to 30), the games scope (G1 to G10) and the release acceptance list live in git history at tag `v0.0.105` (`docs/scope/`). The decisions came from a grilling session on 2026-12-01._

## Shipped baseline

Everything below already works and is the ground this scope stands on: the TMDB movie and TV catalog and the IGDB game catalog behind `/api/v1`; sign up and sign in with email and password; planned and watched movies, episode and season marks, tracked shows, game statuses, 1 to 10 ratings with calculated season and show ratings; the library pages with progress based placement; search with filters; account deletion; the Supabase schema with RLS and pgTAP tests; the Expo app (spec 0033) with native tabs, native controls on iOS and Android, offline cache and the web's visual language. Production serves only its developer.

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| M1 | Mobile first scope and docs cleanup | Cleanup | done |
| M2 | Web pages removed, simple home page | Cleanup | done |
| M3 | Design tokens live in core | Cleanup | done |
| M4 | One host: Netlify | Cleanup | done |
| M5 | `apps/server` and a mobile first repo | Cleanup | done |
| M6 | Feature folders in the mobile app | Mobile best practices | done |
| M7 | FlashList for lists and grids | Mobile best practices | done |
| M8 | Native Android sheets | Mobile best practices | done |
| M9 | Large screens split into sections | Mobile best practices | done |
| M10 | Route error boundaries | Mobile best practices | done |
| M11 | React Compiler cleanup and `expo-image` everywhere | Mobile best practices | done |
| M12 | Version check on CDN cached answers | Store readiness | in-progress |

## Cleanup

Removes everything that only served the website, so what is left is the app, its server and the shared core. Done first, so the best practice work below moves and touches less.

### M1. Mobile first scope and docs cleanup · done
This scope replaces the web scope; the old scope files, the plan history in `prompts/`, the review reports and the performance reports go. `prompts/` stays, empty, for new plans.
**Done when:** `docs/scope/` holds only this file; `prompts/`, `docs/reviews/` and `docs/perf/` hold no old files; no live doc links to a deleted scope file.
- [x] Build it: `/develop mobile first scope and docs cleanup`

### M2. Web pages removed, simple home page · done
Every web page except `/privacy` and `/terms` goes, with its components, server actions, auth forms, web only libraries, tests, the `next-*` skills and `scripts/perf`. The website off system (flag, `403.html`, Netlify 403 rules) goes too, and `/` becomes a static page about the app. `/api/v1` and the `.well-known` link files keep working.
**Done when:** the server has only `/`, `/privacy`, `/terms`, `/api/v1`, the link files, robots and a three page sitemap; any other path answers 404; the home page shows the logo, a one line pitch, "coming soon" store badges driven by one constant that is `null` until release, legal links and TMDB and IGDB attribution, with no client JavaScript; the mobile app works against it unchanged.
spec [0038](../specs/0038-web-pages-removed-home-page/index.md) · code in `apps/server/app/`, `apps/server/components/`
- [x] Design it (spec): `/architect web pages removed, simple home page` (the home page layout has no precedent, so its plan shows it for your approval)
- [x] Build it: `/develop web pages removed, simple home page`
  - [x] Home page, store links constant and cookie free API path (AC-2, AC-3, AC-9, AC-11)
  - [x] Old pages, redirects, proxy and website off removed (AC-1, AC-8, AC-9)
  - [x] Slim shell, static pages and the unused code, tests, deps, skills and perf scripts removed (AC-4, AC-5, AC-6, AC-13)
  - [x] Robots, sitemap, share card and app only legal text (AC-7, AC-10, AC-12)
- [x] Verify it: `/check verify web pages removed, simple home page`
- [x] Test it: `/test web pages removed, simple home page`

### M3. Design tokens live in core · done
The colour tokens move from the web's `globals.css` to a hand written source in `packages/core`. The mobile app reads them from there and the three web pages read a small CSS file made from them.
**Done when:** one token source in `packages/core`; the app looks the same; the web pages look the same; the drift test fails when a generated copy is stale.
spec [0039](../specs/0039-design-tokens-in-core/index.md) · code in `packages/core/src/`, `apps/server/app/`, `apps/mobile/src/theme/`
- [x] Design it (spec): `/architect design tokens live in core`
- [x] Build it: `/develop design tokens live in core`
  - [x] Baseline snapshot, colour maths and `tokens.ts` in core (AC-1, AC-5, AC-6)
  - [x] Mobile reads core directly (AC-4, AC-6)
  - [x] Generated web CSS, slim `globals.css`, share card from core (AC-2, AC-3, AC-6, AC-8)
  - [x] One contrast suite in core and the boundary test updated (AC-1, AC-7)
  - [x] Checks and before and after screenshots, web and simulator (AC-5, AC-9)
- [x] Verify it: `/check verify design tokens live in core`
- [x] Test it: `/test design tokens live in core`

### M4. One host: Netlify · done
Vercel goes. Netlify becomes the only host and the domain behind app links, Supabase `site_url` and its redirect allow list.
**Done when:** no `vercel.json` or Vercel reference is left; `associatedDomains`, the App Link host and the Supabase auth URLs name the Netlify domain; the Supabase config push and the Vercel project shutdown happen only with your approval.
plan [prompts/one-host-netlify.md](../../prompts/one-host-netlify.md) · code in `supabase/config.toml`, `packages/core/src/links/`, `packages/core/src/legal/`, `apps/mobile/app.json`, `apps/server/`, `docs/deploy.md`
- [x] Build it: `/develop one host: Netlify`
  - [x] Repo: `vercel.json` gone, auth URLs, app link host, legal text, region and indexing on Netlify only, docs
  - [x] Remote, with your approval: `supabase config push`, a Netlify deploy, the Vercel project shut down (config push and Vercel project deleted on 2026-12-03; the Netlify deploy of `main` follows the merge)

### M5. `apps/server` and a mobile first repo · done
`apps/web` becomes `apps/server` (`@bestats/server`). The root `AGENTS.md` keeps sections 1 to 14 but describes the app first and the server as its backend; the web only nested `AGENTS.md` files go; specs that no surviving code or doc cites go; the README leads with the app; `pnpm dev` starts Expo.
**Done when:** CI, Netlify and the boundary tests pass with the new path; every link in the `AGENTS.md` files resolves; `docs/specs/` holds only cited specs; `pnpm dev` opens the Expo dev server and a separate script runs the server.
plan [prompts/apps-server-mobile-first-repo.md](../../prompts/apps-server-mobile-first-repo.md) · code in `apps/server/`, `AGENTS.md`, `README.md`, `docs/deploy.md`
- [x] Build it: `/develop apps/server and a mobile first repo`
  - [x] Repo: `apps/web` renamed to `apps/server` (`@bestats/server`), `pnpm dev` starts Expo, `pnpm dev:server` the server; boundary tests on the new path
  - [x] Docs: root `AGENTS.md` app first, the components and seo `AGENTS.md` folded into `app/AGENTS.md` and core's Design rules, README and runbook lead with the app; every spec is still cited, so none went
  - [x] Remote, with your approval: one production deploy with `--filter @bestats/server` (2026-12-05; the site has no Git link, so no package directory setting needed changing)

## Mobile best practices

Brings the Expo app in line with current React Native and Expo guidance (the `vercel-react-native-skills`, `react-native-best-practices`, `expo-router` and `expo-design-system` skills and the Expo docs). The app already uses native tabs, React Compiler, typed routes, `expo-image`, the native search bar and `@expo/ui` controls; these features close the gaps found on 2026-12-01.

### M6. Feature folders in the mobile app · done
Group the app by feature instead of by file type: `src/app/` stays thin routes, `src/features/<area>/` holds each area's screens, components, query hooks and API calls, `src/ui/` holds the shared design system, and `src/lib/` keeps only cross cutting code (API client, query client, session, env).
**Done when:** files only move and imports change, with no behavior change; typecheck, lint and the Jest suite pass; `apps/mobile/AGENTS.md` describes the new layout.
spec [0040](../specs/0040-mobile-feature-folders/index.md) · code in `apps/mobile/src/`, `apps/mobile/AGENTS.md`
- [x] Design it (spec): `/architect feature folders in the mobile app` (the exact folder map)
- [x] Build it: `/develop feature folders in the mobile app`
  - [x] Test baseline, `ui/` design system and a thin `lib/` (AC-2, AC-5, AC-7, AC-8)
  - [x] Account as the thin thread, then auth with thin routes (AC-2, AC-3, AC-8)
  - [x] Tracking, cards, catalog, search, library and titles folders; old folders gone (AC-1, AC-2, AC-3)
  - [x] Layer boundary test, feature `AGENTS.md` files and final checks on the simulator (AC-4, AC-6, AC-7, AC-8, AC-9)
- [x] Verify it: `/check verify feature folders in the mobile app`
- [x] Test it: `/test feature folders in the mobile app`

### M7. FlashList for lists and grids · done
Replace `FlatList` with FlashList v2 (the version Expo recommends), starting with the infinite library and catalog grids.
**Done when:** no `FlatList` is left in the app; infinite scroll, pull to refresh and empty states behave as before; scrolling a long library stays smooth on a device.
- [x] Build it: `/develop FlashList for lists and grids` (code in `apps/mobile/src/features/{cards,library,catalog,titles}`, `apps/mobile/src/ui/{grid-layout.ts,grid-slot.tsx,grid-list.tsx,horizontal-row.tsx}`; plan `prompts/mobile-flashlist.md`)
- [x] Verify it: `/check verify FlashList for lists and grids`
- [x] Test it: `/test FlashList for lists and grids`

### M8. Native Android sheets · done
The filters and score sheets already draw Material 3's `ModalBottomSheet` from `@expo/ui` on Android (since 2026-11-29), the twin of the iOS SwiftUI sheet, but nobody has run them on an Android device. Prove them on the emulator and fix only what fails. Spec [0041](../specs/0041-native-android-sheets/index.md).
**Done when:** no React Native `Modal` is left; the Android filters and score sheets open, drag, close and save like iOS; TalkBack reads them.
- [x] Design it (spec): `/architect native Android sheets`
- [x] Build it: `/develop native Android sheets` (only fixes the check finds)
  - [x] Emulator setup and the score sheet run: every entry and close path, gate, offline save (AC-1 to AC-4)
  - [x] Filters and platforms run: system back, 20 pick cap, reopen reset (AC-5, AC-6; the soft keyboard checked with Gboard on 2026-12-09)
  - [x] TalkBack pass and iOS parity, with the likely fixes: selected score, platform back, checkbox names (AC-7, AC-8)
- [x] Verify it: `/check verify native Android sheets`
- [x] Test it: `/test native Android sheets`

### M9. Large screens split into sections · done
Break the largest screens (the 752 line season screen first, then library, show and the title header) into focused section components, so each part is easy to read and change.
**Done when:** no screen file is over about 300 lines; behavior and look are unchanged; tests still pass.
- [x] Build it: `/develop large screens split into sections` (code in `apps/mobile/src/features/{titles,library}`, guard in `apps/mobile/src/layer-boundary.test.ts`; plan `prompts/mobile-screen-sections.md`)

### M10. Route error boundaries · done
Use Expo Router's per route `ErrorBoundary` so a render crash shows a retry state inside the screen instead of taking down the app.
**Done when:** every route group has an error boundary with the app's error state and a retry; a thrown render error in a test shows it; no private data appears in the error text.
- [x] Build it: `/develop route error boundaries` (code in `apps/mobile/src/ui/route-error.tsx`, wired in `apps/mobile/src/app/_layout.tsx`; plan `prompts/route-error-boundaries.md`)

### M11. React Compiler cleanup and `expo-image` everywhere · done
React Compiler is on, so the hand written `useMemo` and `useCallback` it already covers go, and the last React Native `Image` (the page background) moves to `expo-image`.
**Done when:** no manual memo is left where the compiler handles it; no `Image` from `react-native`; tests and the look are unchanged.
- [x] Build it: `/develop React Compiler cleanup and expo-image everywhere` (code in `apps/mobile/src/`, guarded by `src/ui/theme/react-compiler.test.ts` and `ui-boundary.test.ts`; plan `prompts/react-compiler-expo-image.md`)

## Store readiness

What has to be settled before the app is in the App Store and Google Play, when old versions stay on phones you do not control.

### M12. Version check on CDN cached answers · in-progress
A cached public `/api/v1` answer skips the 400 and 426 version check on a CDN hit, so an app below the minimum version can keep reading cached answers (old feature 30). Decide whether to close the gap, and where, or to accept it on purpose. Decided: a separate CDN copy per app version, and the app's failure messages ask for an update on a 426. Spec [0048](../specs/0048-version-check-cdn-cache.md).
**Done when:** the decision is recorded; an app below `MIN_APP_VERSION` is treated as the decision says whether the CDN or the function answers, proved against the deployed Netlify site; public answers still come from the CDN for supported versions.
- [x] Design it (spec): `/architect version check on CDN cached answers`
- [ ] Build it: `/develop version check on CDN cached answers` (code in `apps/server/lib/api/v1/with-v1.ts` and `updateMessage` in `apps/mobile/src/lib/api.ts`; plan `prompts/version-check-cdn-cache.md`)
  - [x] Server: the version in the CDN's cache key, set by `withV1`, with unit tests and the runbook steps (AC-4 to AC-7)
  - [x] App: the update message on every failing surface, checked on the simulator; has to be in the first store build (AC-8)
  - [ ] Live: production deploy once the owner agrees, then the curl check and its dated result (AC-1 to AC-3, AC-5, AC-7)
- [ ] Verify it: `/check verify version check on CDN cached answers`
- [ ] Test it: `/test version check on CDN cached answers`

## Deferred
Out of scope for this pass, kept so the plan stays honest.
- **End to end tests on a simulator** (Maestro or similar): its own scope after this one.
- **Error monitoring and product analytics**: not selected; either adds a processor, so `/privacy` changes with it.
- **Push notifications** (from spec 0033): a new episode aired for a tracked show.
- **Email delivery and Google sign in** (from spec 0018): an SMTP provider, email confirmations, password recovery on, Google and Sign in with Apple, both added to `PROCESSORS`.
- **A paid Supabase plan** (from spec 0018): the Free project pauses after about a week idle and has no automatic backups.
- **Per user region and timezone on the home rows** (from spec 0021): the home rows use the fixed `PL` region and `Europe/Warsaw`.
- **Data export**: GDPR export requests are handled by email for now.

## Legend

- **Next step** = the first unticked box.
- **needs a decision** = run `/architect` first; otherwise straight to `/develop`. The tag drops once the spec is captured.
- **Status** `planned` → `in-progress` → `done`, plus `existing` and `dropped`.
- Every implementation also follows `AGENTS.md` section 2: a plan in `prompts/<name>.md` that you approve before code changes.
- **Pointer line** (`spec <n> · code in <path>`): the spec link added by `/architect`, the code path by `/develop`.
