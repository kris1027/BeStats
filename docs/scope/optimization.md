# Scope: BeStats Optimization

A speed and cost pass over what users actually run: the mobile app, the `/api/v1` routes that serve it, and the Supabase queries behind them. Nothing new for the user to do; the same app, faster and cheaper to run.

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

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| O1 | Performance baseline and targets | Foundation | done |
| O2 | Perf scripts keep the baseline files | Foundation | planned |
| O3 | Fewer database round trips per `me` answer | Server | planned |
| O4 | `me.titles` TMDB fan out | Server | planned |
| O5 | Functions near the database | Hosting | planned |
| O6 | Icon bundle trim | Mobile | planned |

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

**Approved targets (2026-11-29).** Measured the same way as the [baseline](../perf/baseline-2026-11-29.md): warm p95 from `pnpm perf:api` on live Netlify, call counts from the fixture harness, bundle bytes from `pnpm perf:bundle`.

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
**Done when:** `me.library.*` warm p95 ≤ 600 ms and `me.shows.*.season` ≤ 400 ms on live Netlify; answers, statuses and `Cache-Control` are unchanged; RLS still limits every read to the owner; the harness guards the `db` count on a seeded library.
- [ ] Design it (spec): `/architect fewer database round trips per me answer`

### O4. `me.titles` TMDB fan out · needs a decision
On a cold cache the Home answer reads 24 TMDB titles per request, and each show answer reads 6. Fewer upstream reads per request cuts TMDB load and the Home wait.
**Done when:** `me.titles.home` makes ≤ 6 TMDB calls cold in the harness (ceiling lowered to match); `me.titles.*` warm p95 ≤ 500 ms on live Netlify; catalog metadata is still never stored in Postgres; the answer body is unchanged.
- [ ] Design it (spec): `/architect me.titles TMDB fan out`

## Hosting

### O5. Functions near the database · needs a decision · GA
Netlify's Free plan runs the functions in Ohio while Supabase sits in Frankfurt, so every `db` and `auth` call crosses the Atlantic. This is the biggest single lever on every `me` route and the episode mark, but it is a hosting choice, and `/privacy` states where the functions run.
**Done when:** the functions run in or next to the database's region (or you decide to stay in Ohio and drop this); every `me` target and the episode mark ≤ 400 ms are met on live Netlify; `/privacy`, `PROCESSORS` and `docs/deploy.md` state the new region in the same PR.
- [ ] Design it (spec): `/architect functions near the database`

## Mobile

### O6. Icon bundle trim · needs a decision
`lucide-react-native` ships its whole icon set, 28% of the bundle, while the app uses a few dozen icons.
**Done when:** the iOS Hermes bundle is ≤ 7.5 MB from `pnpm perf:bundle`; every icon still renders the same; a cheap guard keeps the bundle under its new size.
- [ ] Design it (spec): `/architect icon bundle trim`

## O2 onward: candidates

Likely fixes, not yet committed to. On 2026-11-29 the baseline promoted O2 to O6; the rest stay here until a measurement (a phone run, for example) supports them.

- List virtualization for long mobile lists (library pages, seasons, search results).
- TanStack Query tuning: prefetching the next screen, `staleTime` per query, what the persisted cache keeps.
- Image sizes: requesting TMDB and IGDB images at the size each card actually shows.
- Upstream request batching and deduping inside one `/api/v1` request. _Promoted for `me.titles` as O4._
- Cache lifetimes for catalog reads, keeping time sensitive metadata fresh (`AGENTS.md` section 12).
- Indexes for the library and progress queries · GA. _Folded into O3._
- JS bundle trimming on mobile. _Promoted for the icons as O6._
