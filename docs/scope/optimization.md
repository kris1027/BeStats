# Scope: BeStats Optimization

A speed and cost pass over what users actually run: the mobile app, the `/api/v1` routes that serve it, and the Supabase queries behind them. Nothing new for the user to do; the same app, faster and cheaper to run.

**Next up (2026-11-30):** BeStats becomes one Expo project. `/api/v1` moves from the Next.js website into Expo Router API routes on EAS Hosting (O7), the only web pages left are the information pages, served by the same Expo project (O8), and `apps/web` with Next.js, Netlify, Vercel and every web only skill and package is removed (O9). O7 to O9 come before O2 to O6.

**Build approach:** Measure first. O1 records a baseline and you approve a target for each metric; every later feature names the metric it moves and ships with its before and after number.
**Workflow:** Beta (after develop, run `/check verify` then `/test`), the same default as [scope.md](scope.md). Features that touch auth, the caching of private data, or RLS and indexes carry a `· GA` tag, which adds a fresh model review and `/document`. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit. You decide when a feature is `done`._

_This is the third scope for BeStats, after [scope.md](scope.md) (features 1 to 29) and [games.md](games.md) (G1 to G10); optimization features are numbered O1 onward so the three never collide. The stack, tooling and product rules stay in `AGENTS.md`. The decisions below were settled in a grilling session on 2026-11-29._

## Settled decisions (2026-11-29)

- **Why:** a general pass driven by how the app feels to use, not a single complaint. Speed (response time, payload size, bundle size) and cost (Netlify credits, TMDB and IGDB calls) are in; code health refactoring is not.
- **Surfaces:** the Expo app (`apps/mobile/`), `/api/v1` with the `lib/tmdb/` and `lib/igdb/` caching behind it, and Supabase queries and indexes. The web pages (403 in production since 2026-11-21) and the build, CI and dev loop are out.
- **Where we measure:** the live Netlify API, the fixture harness for upstream call counts, and the iOS Hermes bundle from `pnpm perf:bundle`. A local run only checks a fix before it ships and is never a baseline number.
- **How we measure:** one off scripts in `scripts/` plus React Native DevTools and Expo's bundle tools, run by hand. No monitoring or analytics service is added, so no new processor, and `/privacy`, `/terms`, `PROCESSORS` and the store answers stay as they are.
- **Baseline set:** the `/api/v1` routes behind cold start, the Home carousels, a show page with seasons, marking an episode watched, the library pages, and search. For each route: p50 and p95 time, response size, and the TMDB and IGDB calls one request makes.
- **Targets:** set after O1 from what it finds, approved by you per metric, then recorded in this file.
- **Guardrails:** no behavior or product rule changes and no redesign. Catalog metadata is still never stored in Postgres (see `AGENTS.md` section 7); a fix that would need it comes back to you as its own decision. Private responses stay out of shared caches (section 11). One small PR per fix, each carrying its before and after number.
- **Both hosts:** a caching or header change must behave the same on Netlify (primary) and Vercel (fallback); it is checked against both and measured on Netlify.
- **Regression guards:** where a guard is cheap and deterministic (upstream call counts per request, payload size, bundle size) it lands in CI with its fix. Timings are too noisy for CI and live only in this file.
- **Done when:** every approved target is met or explicitly dropped by you, and every guard is in CI.

## Amendment: one Expo project (2026-11-30)

Settled in a grilling session on 2026-11-30. Where it differs from the decisions above, this wins.

- **Why:** the product is the mobile app. The website (403 in production since 2026-11-21) only carries `/api/v1`, and a whole Next.js app, two hosts and their configs, tests and skills is a lot to run for that. One Expo project, one framework and one deploy tool (EAS already builds and updates the app) is cheaper to run and simpler to change.
- **Shape:** the app keeps a thin backend, never calling TMDB, IGDB or Supabase writes in a way that ships a secret or trusts the client for a product rule. The TMDB token and IGDB credentials stay server only (`AGENTS.md` section 11), the shared catalog cache stays (IGDB allows 4 requests a second for the whole app), and the date rules (movie release day, aired episodes only, the game release gate) stay checked on the server. Talking to Supabase straight from the phone and Supabase Edge Functions were considered and not taken.
- **Backend:** `/api/v1` becomes Expo Router API routes (`+api.ts`) inside `apps/mobile`, deployed with `eas deploy` to EAS Hosting. The routes keep their paths, request and response shapes and status codes, so the app's `/api/v1` client changes only its base URL. Catalog caching moves from Next's `use cache` to `Cache-Control` and `CDN-Cache-Control` on EAS Hosting; private answers stay `private, no-store` (section 11). Catalog metadata is still never stored in Postgres.
- **Website:** only information is left on the web: a one screen home page at `/`, `/privacy`, `/terms` and the `.well-known` app link files, all served by the same Expo project. The password reset already happens in the app; the web only holds the link files that hand the reset email's link to it. An app link opened in a browser (`/reset-password/app`, or a shared `/movies/`, `/shows/` or `/games/` link) shows the home page with the store links and a line saying the link opens in the BeStats app, so the separate reset fallback page goes too. Every other page, the auth pages and Server Actions, `/showcase`, the sitemap and the 403 proxy go. No Vite: the Expo web export renders the info pages, so there is no second web framework.
- **Removed:** `apps/web`, Next.js and its packages, `netlify.toml`, `vercel.json`, the Netlify and Vercel projects, the `next-*` skills in `.agents/skills/` and `skills-lock.json`, and the web only tests, scripts and nested `AGENTS.md` files. `packages/core` stays. History stays: `prompts/`, `docs/specs/`, `docs/reviews/`, `docs/screenshots/` and `docs/perf/` are records, not living docs.
- **Supabase stays:** Postgres, RLS and Auth were checked against Convex, Firebase and an assembled stack and kept; O1 found the slowness in the host's region and the TMDB fan out, not in Supabase, and after O7 the API is the only thing that talks to the database.
- **Hosts:** EAS Hosting is the one host, replacing "Both hosts" above. Netlify keeps serving `/api/v1` until no supported app build still calls it.
- **Measuring:** O1's numbers and targets are Netlify era and stay only as history. O7 checks only that no route got slower than the Netlify baseline before the app switches. O10 is the second baseline, on EAS Hosting and on the phones, and the targets you approve there replace O1's; O3, O4 and O6 aim at O10's targets.
- **Secrets and env:** EAS environment variables (`eas env`) per environment (development, preview, production) replace the hand kept `.env.production.local`. The TMDB and IGDB credentials have `secret` visibility and reach only the API routes, at `eas deploy --environment <env>`; they never enter the app bundle. `EXPO_PUBLIC_*` values are plain or sensitive, never secret.
- **Shipping:** EAS Workflows deploy a preview of the API and info pages on every pull request, deploy production on merge, and publish JS only changes as EAS Updates. EAS Hosting deployments are immutable, so a rollback reassigns the `production` alias (`eas deploy:alias --prod --id=<id>`). GitHub Actions `checks.yml` keeps typecheck, lint and tests.
- **Cutover:** with the `fingerprint` runtime version, the new `EXPO_PUBLIC_API_BASE_URL` is a JS only change, so the app switches through a staged EAS Update (10%, 50%, 100%, checking crash rates at each step) and rolls back by republishing the previous update. Builds too old to take it keep calling Netlify until `MIN_APP_VERSION` passes them.
- **Crash and error watch:** EAS Update Insights (launches and crash rates per update) watches every rollout. Expo is already a processor with this move, so no other vendor is added and Sentry is not taken.
- **Edge:** EAS Hosting runs the API on Cloudflare's edge, in the Workers runtime near the user, with its CDN cache split across locations, while the database stays in Frankfurt. So every `lib/` dependency must run on Workers, and round trips to the database and cold catalog calls matter more than on Netlify; O3 moves up for this reason.
- **One contract:** each `/api/v1` answer is a Zod schema in `packages/core`; the route checks what it sends against it and the app's client takes its types from the same schema, so app and API never drift.
- **On device numbers:** best practice for mobile performance puts scroll frame rate and startup time first, and O1 measured neither (nor the Android bundle). O10 adds them to the second baseline, and the list and image candidates wait on its evidence.
- **Legal:** EAS Hosting (Expo, on Cloudflare) becomes a processor, for the API and for EAS Update Insights, and Netlify and Vercel stop being ones, so `PROCESSORS`, `/privacy`, `/terms`, `LEGAL_LAST_UPDATED` and `docs/store-privacy-labels.md` change in the PR that switches the app over.

## At a glance

Order: O7, O8, O9, O2, O10, then O3, O4, O6. O5 is superseded by O7.

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| O7 | `/api/v1` on Expo API routes | One Expo project | planned |
| O8 | Information pages on Expo web | One Expo project | planned |
| O9 | Retire the website | One Expo project | planned |
| O10 | Second baseline: EAS Hosting and on device | Foundation | planned |
| O1 | Performance baseline and targets | Foundation | done |
| O2 | Perf scripts keep the baseline files | Foundation | planned |
| O3 | Fewer database round trips per `me` answer | Server | planned |
| O4 | `me.titles` TMDB fan out | Server | planned |
| O5 | Functions near the database | Hosting | superseded by O7 |
| O6 | Icon bundle trim | Mobile | planned |

## One Expo project

### O7. `/api/v1` on Expo API routes · needs a decision · GA
Move every `/api/v1` route, with the `lib/tmdb/`, `lib/igdb/`, `lib/tracking/` and `lib/auth/` server code behind it, out of the Next.js app into Expo Router API routes in `apps/mobile`, deployed to EAS Hosting. It touches auth, the caching of private data and the secrets, hence GA.
**Needs a decision:** where the server code lives in `apps/mobile` and how the bundler keeps it out of the app binary; how each `use cache` read maps to CDN caching on EAS Hosting, including feature 30 in [scope.md](scope.md) (the version check on CDN cached answers); how the request counter and `Server-Timing` from O1 work there; which `lib/` code and packages need changes to run on the Workers runtime (`node:` APIs, `server-only`); how far the `/api/v1` answers already have Zod schemas in `packages/core` shared with the app's client, and filling the gaps.
**Settled (2026-11-30):** secrets and env in EAS environment variables; PR previews, production on merge and alias rollback through EAS Workflows; the app switches through a staged EAS Update watched with EAS Update Insights; Netlify stays until `MIN_APP_VERSION` passes the last build without the update (see the amendment).
**Done when:** every route in the O1 route map answers on EAS Hosting with the same body, status and `Cache-Control` as on Netlify; private answers never reach a shared cache; the security boundary, cross user and route tests pass against the new code; the upstream call ceilings hold in the fixture harness and in a cold run on EAS Hosting; every answer passes its shared Zod schema; no TMDB or IGDB secret is in the app bundle or in any `EXPO_PUBLIC_*` value; a pull request gets a preview deployment, a merge deploys production, and a rollback by alias is tried once; the app runs on the new API in a release build, reached through a staged EAS Update with crash rates watched in EAS Update Insights; before the app switches, warm p95 of every route on EAS Hosting is no worse than the Netlify baseline (the full second baseline is O10).
- [ ] Design it (spec): `/architect api v1 on expo api routes`
- [ ] Build it: `/develop api v1 on expo api routes`
- [ ] Verify it: `/check verify api v1 on expo api routes`
- [ ] Review it: `/check review api v1 on expo api routes`

### O8. Information pages on Expo web · needs a decision
The web keeps only what the stores and the app's links need (no separate reset page; settled 2026-11-30), rendered by the Expo web export from the same project.
**Settled (2026-11-30):** `/` is a one screen home page (what BeStats is, the App Store and Google Play links, a contact email, links to privacy and terms), which also serves as the stores' support URL. The domain is the free `expo.app` subdomain; it goes into `associatedDomains`, the Android intent filters and Supabase's `site_url` and redirect list (`supabase config push`), and since a later domain change needs a new native build, moving to an own domain is its own decision.
**Needs a decision:** how the web export renders only these pages and never the app's screens.
**Done when:** `/` shows the home page with the store links and contact; `/privacy` and `/terms` render the same facts from `packages/core/src/legal/`; the `.well-known` files are served from the app link domain and a reset link and a title link open the app on iOS and Android; the same links opened in a browser show the home page with the line that they open in the app, and never exchange a reset code; the TMDB and IGDB logos are served unchanged (hash checked); no other path renders a page.
- [ ] Design it (spec): `/architect information pages on expo web`
- [ ] Build it: `/develop information pages on expo web`
- [ ] Verify it: `/check verify information pages on expo web`

### O9. Retire the website · GA
Remove the Next.js app once O7 and O8 serve everything it did.
**Done when:** `apps/web`, Next.js and every package only it used are gone from the workspace; `netlify.toml`, `vercel.json` and the Netlify and Vercel projects are removed (Netlify only after no supported build calls it); the `next-*` skills are removed from `.agents/skills/` and `skills-lock.json`, and the `eas-hosting` skill is added; CI, `package.json` scripts, `scripts/` (perf, `api-local.sh`, `dev-docker.sh`) and the boundary tests point at `apps/mobile`; root and nested `AGENTS.md`, `docs/deploy.md` (rewritten for EAS Workflows, aliases, rollback and staged updates), `docs/scope/acceptance.md` and `scope.md` describe one Expo project; `PROCESSORS`, `/privacy`, `/terms`, `LEGAL_LAST_UPDATED` and the store answers name EAS Hosting and drop Netlify and Vercel; `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm test:db` pass.
- [ ] Build it: `/develop retire the website`
- [ ] Verify it: `/check verify retire the website`
- [ ] Review it: `/check review retire the website`

## Second baseline

### O10. Second baseline: EAS Hosting and on device
O1's numbers were measured on Netlify, which O7 retires, and never covered the phone itself. One new baseline on the new host and on real phones replaces them, so O3, O4, O6 and the candidates have current numbers and targets.
**Done when:** `pnpm perf:api` runs against EAS Hosting and records p50, p95 and response size for every route in the route map, warm and cold, including one run from outside the EU; the fixture harness and a cold run on EAS Hosting record the TMDB and IGDB calls per request; a release build records cold start to the first usable Home screen on an iPhone and a mid range Android phone; scroll frame rate is recorded on the library pages, the poster grid and a season list (`agent-device react-devtools profile`, or React Native DevTools); `pnpm perf:bundle` records the Hermes bundle for iOS and Android; the numbers are written to `docs/perf/` with the slowest findings ranked; you approve a target per metric, the targets are written into this file and replace O1's.
- [ ] Design it (spec): `/architect second baseline`
- [ ] Build it: `/develop second baseline`
- [ ] Verify it: `/check verify second baseline`
- [ ] Turn the findings into numbered features: `/scope`

## Foundations

### O1. Performance baseline and targets · done
Measure the app as users get it, so every later fix has a number to beat and a target to reach. Spec: [0037](../specs/0037-performance-baseline-targets/index.md).
**Done when:** repeatable measurement scripts live in `scripts/`; a baseline report records p50, p95, response size and upstream call count for every `/api/v1` route behind the baseline screens on live Netlify; the JS bundle size is recorded; the report ranks the slowest and costliest findings; you approve a target per metric and the targets are written into this file.
- [x] Design it (spec): `/architect performance baseline and targets`
- [x] Build it: `/develop performance baseline and targets`
  - [x] The thin thread: the request scoped counter and `Server-Timing` header in `withV1` and `tmdbRequest`, `use cache` counting proven, one route timed live on Netlify and checked on Vercel (AC-1 to AC-4, AC-6, AC-10). Two changes from the plan: Next.js 16.3.5 fills `use cache` reads outside the request's store, so the live header carries `db` and `auth` only and the catalog counts come from the fixture harness (build plan step 2 fallback); the Vercel check is blocked while that account is blocked
  - [x] Every count and every route: IGDB, token, `db` and `auth` counting, the measure account with its recipe and seed, the full route map with the episode write pairs, the coverage test and the fixture harness with ceilings (AC-5 to AC-9, AC-17)
  - [x] App side tools: `perf:bundle` (AC-11)
  - [x] The baseline run and report in `docs/perf/`, then your approved target per metric written into this file (AC-13, AC-15): [baseline-2026-11-29.md](../perf/baseline-2026-11-29.md)
- [x] Verify it: `/check verify performance baseline and targets` (2026-11-29; the Vercel half of AC-4 dropped by you)
- [x] Test it: `/test performance baseline and targets`
- [x] Turn the findings into numbered features: `/scope` (2026-11-29: O2 to O6, and feature 30 in [scope.md](scope.md))

**Approved targets (2026-11-29), Netlify era.** Replaced by O10's targets once approved; kept as history. Measured the same way as the [baseline](../perf/baseline-2026-11-29.md): warm p95 from `pnpm perf:api` on live Netlify, call counts from the fixture harness, bundle bytes from `pnpm perf:bundle`.

| Metric | Baseline | Target |
|---|--:|--:|
| Warm p95, every `me.library.*` route | 1085 ms (worst) | ≤ 600 ms |
| Warm p95, `me.titles.*` | 910 ms (worst) | ≤ 500 ms |
| Warm p95, `me.shows.*.season` | 655 ms (worst) | ≤ 400 ms |
| Warm p95, episode mark | 493 ms | ≤ 400 ms |
| Warm p95, a CDN cached public route | 210 ms (worst) | ≤ 150 ms |
| Warm p95, `shows.*.extras` | 245 ms | ≤ 250 ms (hold) |
| TMDB calls, `me.titles.home`, cold | 24 | ≤ 6 |
| Hermes bundle size, iOS | 9.15 MB | ≤ 7.5 MB |

### O2. Perf scripts keep the baseline files
A check run of `perf:api` or `perf:bundle` on the day of a baseline saves its output over `docs/perf/raw/<date>-*.json`, so a quick check can quietly replace the numbers a report cites. Every later before and after number leans on those files.
**Done when:** a check run (`--only`, `--no-write`, or any run on a day whose raw file is committed) never replaces a committed raw file; a new baseline still saves on purpose; the script tests cover both.
- [ ] Build it: `/develop perf scripts keep the baseline files`

## Server

### O3. Fewer database round trips per `me` answer · needs a decision · GA
Each `db` call costs about 100 to 150 ms today, and `me.library.tv.up-next` and `.watched` make 4 of them. Fewer round trips per answer helps on any host. The library ceilings only guard an empty fixture library, so the guard needs a seeded one.
**Done when:** `me.library.*` and `me.shows.*.season` warm p95 meet O10's targets on EAS Hosting (Netlify era: ≤ 600 ms and ≤ 400 ms); answers, statuses and `Cache-Control` are unchanged; RLS still limits every read to the owner; the harness guards the `db` count on a seeded library.
- [ ] Design it (spec): `/architect fewer database round trips per me answer`

### O4. `me.titles` TMDB fan out · needs a decision
On a cold cache the Home answer reads 24 TMDB titles per request, and each show answer reads 6. Fewer upstream reads per request cuts TMDB load and the Home wait.
**Done when:** `me.titles.home` makes ≤ 6 TMDB calls cold in the harness (ceiling lowered to match); `me.titles.*` warm p95 meets O10's target on EAS Hosting (Netlify era: ≤ 500 ms); catalog metadata is still never stored in Postgres; the answer body is unchanged.
- [ ] Design it (spec): `/architect me.titles TMDB fan out`

## Hosting

### O5. Functions near the database · superseded by O7
_Superseded on 2026-11-30: O7 moves the API off Netlify, so the Ohio hop goes with it. O10's second baseline shows whether the `me` routes still need a region fix on EAS Hosting._
Netlify's Free plan runs the functions in Ohio while Supabase sits in Frankfurt, so every `db` and `auth` call crosses the Atlantic. This is the biggest single lever on every `me` route and the episode mark, but it is a hosting choice, and `/privacy` states where the functions run.
**Done when:** the functions run in or next to the database's region (or you decide to stay in Ohio and drop this); every `me` target and the episode mark ≤ 400 ms are met on live Netlify; `/privacy`, `PROCESSORS` and `docs/deploy.md` state the new region in the same PR.

## Mobile

### O6. Icon bundle trim · needs a decision
`lucide-react-native` ships its whole icon set, 28% of the bundle, while the app uses a few dozen icons.
**Done when:** the iOS and Android Hermes bundles meet O10's targets from `pnpm perf:bundle` (Netlify era: iOS ≤ 7.5 MB); every icon still renders the same; a cheap guard keeps the bundle under its new size.
- [ ] Design it (spec): `/architect icon bundle trim`

## O2 onward: candidates

Likely fixes, not yet committed to. On 2026-11-29 the baseline promoted O2 to O6; the rest stay here until a measurement (a phone run, for example) supports them.

- List virtualization for long mobile lists (library pages, seasons, search results), FlashList v2 or Legend List where O10's frame rate numbers show dropped frames.
- TanStack Query tuning: prefetching the next screen, `staleTime` per query, what the persisted cache keeps.
- Image sizes: requesting TMDB and IGDB images at the size each card actually shows, where O10 shows image decoding or memory cost.
- Upstream request batching and deduping inside one `/api/v1` request. _Promoted for `me.titles` as O4._
- Cache lifetimes for catalog reads, keeping time sensitive metadata fresh (`AGENTS.md` section 12).
- Indexes for the library and progress queries · GA. _Folded into O3._
- JS bundle trimming on mobile. _Promoted for the icons as O6._
