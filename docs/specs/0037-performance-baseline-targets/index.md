# 0037. Performance baseline and targets

**Date**: 2026-11-29
**Status**: In Progress
**Amended**: 2026-11-29. Real phone checks are out of scope by your call: the phone numbers of AC-12 and AC-13, the recorded session of AC-14 and the release build check of AC-16 are not run. `docs/perf/protocol.md` and `pnpm perf:session` stay for a later run. The baseline and the targets cover the live API, the upstream call counts and the bundle only.

## Summary

This spec decides how BeStats measures its own speed and cost before anything gets optimized (scope feature O1 in [docs/scope/optimization.md](../../scope/optimization.md)). The API learns to report how many TMDB, IGDB and Supabase calls each answer made, through a standard `Server-Timing` header. A few scripts time every `/api/v1` route behind the baseline screens on live Netlify, and a written protocol times the same screens on a release build iPhone using screen recordings and Xcode Instruments. Together they produce one ranked baseline report in `docs/perf/`, and you approve an absolute target for each metric, which then goes into the optimization scope.

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As the developer, I want a repeatable number for each screen and route so that every later fix can prove it helped.
- As the developer, I want to see how many upstream calls each answer costs so that I can cut Netlify credits and TMDB and IGDB load where it matters.
- As the developer, I want a ranked list of the worst findings so that `/scope` can promote the right O2 onward features.

**Acceptance criteria**:
- **AC-1**: Every `/api/v1` answer (success and failure, public and `me`, every early return in `withV1` included) carries a `Server-Timing` header with `tmdb`, `igdb`, `db` and `auth` entries, each giving the call count made while building that answer (`desc`) and the summed time of those calls (`dur`, ms; parallel calls add up, so it can exceed wall time). It carries no endpoint, ID, token or user data.
- **AC-2**: Calls made inside a `use cache` read are counted against the request that ran them; a cache hit counts zero. A request that starts no upstream call reports `0` for each entry, never omits the header. Known undercount, stated in the report: a background revalidation, or a request that joins a fill another request started, runs outside the asking request's store and is not counted there.
- **AC-3**: Concurrent requests on one warm function never mix their counts (each count is scoped to its own request, not a module level total).
- **AC-4**: The header behaves the same on Netlify (primary) and Vercel (fallback): present on a fresh function answer, and on a CDN cached public answer the header stored at fill time is replayed as is (so a CDN hit's counts describe the fill, not that request).
- **AC-5**: A Vitest harness calls each baseline route's handler with `fetch` stubbed from fixtures on a cold cache and records its TMDB, IGDB, Supabase and auth call counts. It asserts each count against a ceiling in `apps/web/app/api/v1/upstream-ceilings.json` (`<=`), written by running the harness with `--update` and reviewed in the diff, so a regression fails CI. It makes no network call.
- **AC-6**: `pnpm perf:api` times every route in the route map against live Netlify: one cold first request recorded on its own, then 20 sequential warm requests, giving p50 and p95 of the script's wall time, response size (wire bytes counted from the raw stream with `Accept-Encoding: br, gzip`, and decoded bytes from one extra `identity` read), the call counts per sample, and the CDN cache status per sample. Cost uses only the counts from samples the CDN missed or bypassed; CDN hit samples are reported as their own group.
- **AC-7**: The episode watched write is measured as 20 mark then unmark pairs on the measure account, on an episode the script first reads as unmarked. A `finally` block and a SIGINT (Ctrl+C) handler unmark it, so the account ends every run (including a failed or interrupted one) with the same marks it started with.
- **AC-8**: `me` routes run as the dedicated measure account. The script signs in with credentials from a gitignored env file, and no token, email, password or user ID appears in its output, the raw JSON or the report.
- **AC-9**: `pnpm perf:seed` builds the measure account's library through `/api/v1` to the fixed recipe in `scripts/perf/recipe.ts` (explicit TMDB and IGDB IDs: about 50 tracked shows, 100 movies, 25 games, at least 3 shows of 10 or more seasons fully marked). It diffs the recipe against `me/library` and the title states and writes only what is missing, so running it again on a seeded account changes nothing. It never signs up: you create the account by email and password in the app and confirm its email by hand.
- **AC-10**: An upstream refusal during a run (a 429, a 5xx, a timeout) is recorded on that sample, and one failed sample marks the route `incomplete` in the output; the script never retries a sample silently and never reports a percentile from fewer than 20 good samples.
- **AC-11**: `pnpm perf:bundle` records the iOS Hermes bundle size (bytes) from `npx expo export --platform ios`, and the report lists the largest modules from Expo Atlas.
- **AC-12**: `docs/perf/protocol.md` gives exact, repeatable steps for the phone numbers: cold start to an interactive Home, the Home carousels, a show page with seasons, marking an episode watched, the library pages and search, each timed from a 60 fps screen recording over 5 runs (median reported), with the start frame and the end frame defined per screen. Frame smoothness for Home carousels, a long library page and a season list comes from Xcode Instruments Animation Hitches (hitch time ratio, ms per s). Android is recorded as `not measured`.
- **AC-13**: The baseline report `docs/perf/baseline-<date>.md` records the build (app version, build profile, commit), the network (home Wi-Fi) and where the scripts ran, every number from AC-6, AC-11 and AC-12, and two ranked lists: **speed** (screens by felt time, and the routes behind them by warm p95) and **cost** (routes by upstream calls per request times calls per normal session). The raw script output sits beside it as `docs/perf/raw/<date>-*.json`.
- **AC-14**: Calls per normal session come from one recorded 5 minute session on the phone (Home, a show, mark an episode, Library, Search), counted by a development only request log in `apiRequest` that release builds strip out. Each line is `[perf] METHOD routeName` (the route pattern, never an ID) on the Metro console; you save the log to a file and `pnpm perf:session <file>` counts calls per route.
- **AC-15**: Each metric in the report has a proposed absolute target, and you approve, edit or drop each one; the approved targets are written into `docs/scope/optimization.md` under O1.
- **AC-16**: No user facing behavior changes: no answer body, status or `Cache-Control` changes, no screen changes, and `/privacy`, `/terms`, `PROCESSORS` and the store answers stay as they are.
- **AC-17**: A test fails when a route file under `apps/web/app/api/v1/` is neither in the route map nor on its explicit exclude list, so a new route can't go unmeasured without anyone noticing.

## Decision

**Chosen option**: Option 1: Request scoped counters with a `Server-Timing` header, plus scripts and a written phone protocol.

The API counts its own upstream calls per request and says so in `Server-Timing`; plain Node scripts time the live API and build the measure account; a written protocol times the phone from screen recordings and Instruments; one report ranks the findings and collects your targets.

**Implementation skills**: `supabase` (`.agents/skills/supabase/`), for the counting `fetch` on the bearer client · `vercel-react-native-skills` (`.agents/skills/vercel-react-native-skills/`) and `react-native-best-practices` (`.agents/skills/react-native-best-practices/`), for what to look at in the Instruments and bundle findings · `next-dev-loop` (`.agents/skills/next-dev-loop/`), for checking the header in the running app.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: no schema change. The measure account is an ordinary user with ordinary rows, made by sign up and filled by the seed script.

**Upstream counter** (`apps/web/lib/perf/upstream-count.ts`, new, server only):
- An `AsyncLocalStorage` (Node's per request context store) holding `{ tmdb: { n, ms }, igdb: { n, ms }, db: { n, ms }, auth: { n, ms } }`.
- `withV1`'s current body becomes an inner function; the exported `handle` runs the store around it and appends the header to whatever `Response` comes back, in one place. That covers all of its answers (version 400 and 426, the bearer 401, input 400, 204, success, failure and the catch) without touching each one.
- `tmdbRequest` (`lib/tmdb/client.ts`) and the IGDB request function (`lib/igdb/client.ts`) add one per attempt (a retry is a second call, since it costs a second upstream request) with its elapsed ms. The Twitch token fetch (`lib/igdb/token.ts`) counts under `igdb`.
- The Supabase clients in `lib/supabase/bearer.ts` get a counting `global.fetch`, wrapped inside the skew retry (`withJwtSkewRetry(countingFetch(fetch))`) so each attempt counts. Calls to Supabase Auth (`/auth/v1/`, JWKS) count under `auth`; every other call (PostgREST, RPC) counts under `db`. `verifyBearer`'s client gets the same wrapper, so token checks are counted too.
- No store (a page render, a test outside `withV1`) means the add is a no op, never an error.

**Header format** (one line, entries in this order):
`Server-Timing: tmdb;dur=212;desc="3", igdb;dur=0;desc="0", db;dur=41;desc="2", auth;dur=0;desc="0"`

`dur` is summed call time, not wall time; speed numbers in the report always come from the script's wall time.

**Route map** (`scripts/perf/routes.ts`): each entry is a screen from the baseline set, the routes it calls, and fixed sample IDs (one long show of 10 or more seasons, one ordinary show, one movie, one game, one season, one search query per media type with a filter). `/develop` fills the exact list by reading each screen's queries in `apps/mobile/src/`; expected at least `lists/[type]/[list]`, `me/titles`, `shows/[id]`, `shows/[id]/seasons/[n]`, `shows/[id]/extras`, `me/shows/[id]/seasons/[n]`, `me/episodes/[episodeId]` (PUT and DELETE), `me/library`, `search`, `genres`, `platforms`, `config`. The same file holds an explicit exclude list with a reason per route (account delete, profile, the Undo restores, and any route no baseline screen calls), which the AC-17 test reads.

**Scripts and outputs**:

| Command (repo root) | What it does | Writes |
|---|---|---|
| `pnpm perf:seed` | Signs in as the measure account and builds the library recipe through `/api/v1`, skipping what already exists | nothing in the repo |
| `pnpm perf:api` | Times the route map on `PERF_API_BASE` (cold + 20 warm, sequential) | `docs/perf/raw/<date>-api.json` |
| `pnpm perf:session <file>` | Counts `[perf]` lines per route in a saved Metro log | `docs/perf/raw/<date>-session.json` |
| `pnpm perf:bundle` | Runs `npx expo export --platform ios` in `apps/mobile`, records the Hermes bundle bytes, prints how to open Expo Atlas | `docs/perf/raw/<date>-bundle.json` |
| (by hand) | Follows `docs/perf/protocol.md` on the iPhone | numbers typed into the report |

Scripts are TypeScript run by Node's type stripping (as `pnpm tokens` already is), live in `scripts/perf/`, use only `fetch` and `@supabase/supabase-js` (already a dependency), and print a short table to the terminal.

**Value sourcing**:

| Action | Value produced or shown | Source |
|---|---|---|
| Header | call counts, summed ms | the request scoped counter, added in `tmdbRequest`, the IGDB client, the token fetch and the bearer Supabase fetches (split into `db` and `auth` by URL path) |
| `perf:api` | p50, p95 | 20 warm sample wall times measured by the script (`performance.now()` around `fetch` until the body is read) |
| `perf:api` | cold time | the first request of the run for that route, recorded apart |
| `perf:api` | wire bytes | the raw response stream's byte count, requested with `Accept-Encoding: br, gzip` |
| `perf:api` | decoded bytes | the body's byte length from one extra request with `Accept-Encoding: identity` |
| `perf:api` | counts used for cost | the median over samples whose cache status is a miss or bypass |
| `perf:api` | the episode to mark | the first unmarked regular, aired episode of the recipe's long show, read with `GET me/shows/[id]/seasons/[n]` before writing |
| `perf:seed` | titles to add | `scripts/perf/recipe.ts` (fixed IDs), diffed against `me/library` and `me/titles` |
| `upstream-calls.test.ts` | ceilings | `upstream-ceilings.json`, written by `--update` and reviewed in the diff |
| `perf:api` | CDN cache status | the `Cache-Status` header (Netlify), `x-vercel-cache` (Vercel), stored raw |
| `perf:api` | app version header | `version` in `apps/mobile/app.json`, sent as `X-BeStats-App-Version` |
| `perf:api`, `perf:seed` | access token | Supabase password sign in with `PERF_ACCOUNT_EMAIL` and `PERF_ACCOUNT_PASSWORD`, kept in memory only |
| `perf:api` | API base URL | `PERF_API_BASE` (the live Netlify URL; the Vercel URL for the AC-4 check) |
| Report | commit, app version, build profile | `git rev-parse HEAD`, `app.json`, the EAS or personal build you installed (typed by you) |
| Report | phone times, hitch ratio | `docs/perf/protocol.md` runs, typed in by you |
| Report | calls per session | `perf:session` over the saved AC-14 Metro log |
| Report | cost rank | upstream calls per request (median over CDN miss or bypass samples) times calls per session |
| Report | proposed targets | proposed by the agent from the baseline, approved per metric by you |

**Key invariants**:
- The header never carries an endpoint, path, ID or anything from the request.
- Counting never changes control flow: a counter failure is swallowed, never a failed answer.
- The scripts only read, apart from the seed recipe and the AC-7 mark and unmark pairs, and they only ever write to the measure account.
- A timing number comes only from live Netlify and a release build; local runs check a fix but are never written into a report.

**Security model**:
- The header is public and carries only counts and durations, which reveal no user data (AGENTS.md section 11, logs and responses carry nothing sensitive).
- `me` answers stay `private, no-store`; the header changes no caching.
- The measure account is an ordinary user under the same RLS as everyone; the scripts use the publishable key and the account's own session, never a service role key (AGENTS.md section 5, `security-boundary.test.ts`).
- Credentials live only in `scripts/perf/.env.perf.local`, covered by the existing `.env*` rule in `.gitignore`. A committed `scripts/perf/.env.perf.example` holds placeholders.
- The scripts redact the `Authorization` header from any error they print.

**Configuration required** (in `scripts/perf/.env.perf.local`, never in the app's env):
- `PERF_API_BASE`: the API host to measure.
- `PERF_SUPABASE_URL`, `PERF_SUPABASE_PUBLISHABLE_KEY`: the cloud project's public values, for the sign in.
- `PERF_ACCOUNT_EMAIL`, `PERF_ACCOUNT_PASSWORD`: the measure account.

**Critical test scenarios**:
- Happy path: `GET /api/v1/shows/{id}` on a cold cache answers with `tmdb;desc="N"` where N matches the harness count, and the next request answers `desc="0"` from the cache, verifies **AC-1**, **AC-2**, **AC-5**.
- Concurrency: two parallel handler calls with different stubbed call counts each report their own count, verifies **AC-3**; two concurrent cold requests for the same cached read show the documented undercount (the joiner may count zero), verifies **AC-2**.
- CDN replay: a sample marked as a CDN hit is left out of the cost median and shown in its own group, verifies **AC-4**, **AC-6**.
- Coverage: adding a dummy route file that is neither mapped nor excluded fails the test, verifies **AC-17**.
- Failure answer: a 404 and a 401 still carry the header with zeros where nothing ran, verifies **AC-1**.
- Retry: a TMDB 503 then a 200 counts 2, verifies **AC-1**.
- Script failure: a stubbed 429 mid run marks the route `incomplete` and prints no percentile, verifies **AC-10**.
- Interrupted write run: killing `perf:api` during the mark and unmark pairs, then rerunning it, leaves the account's marks as before, verifies **AC-7**.
- Redaction: a script error on a `me` route prints no token and the raw JSON holds no email or user ID, verifies **AC-8**.
- No behavior change: the existing `routes.test.ts` and `with-v1.test.ts` pass unchanged apart from the new header assertions, verifies **AC-16**.

## Build plan

The scope's approach is **Measure first**, run here as a thin end to end thread: one route counted, deployed and timed live before the rest are added, so the hard part (counting inside `use cache` on Netlify) is proven first.

1. Add `lib/perf/upstream-count.ts`, open it in `withV1`, count in `tmdbRequest`, and write the header; unit tests for the format, zeros, retries and concurrent requests, satisfies **AC-1**, **AC-2**, **AC-3**.
2. Prove `use cache` reads still count: a test (and a check in `next dev` with `next-dev-loop`) that a cold `shows/{id}` counts its TMDB calls and a warm one counts zero. Fallback if the store does not reach inside the cache scope: the live header keeps the `db` and `auth` entries only (those run outside the cache), upstream counts come from the AC-5 harness alone, and the report says so; the build goes on without a new decision, satisfies **AC-2**.
3. Extend the counter to the IGDB client, the Twitch token fetch and the bearer Supabase fetches (`db` and `auth`), satisfies **AC-1**.
4. Write `scripts/perf/routes.ts` with one route (`shows/[id]`) and `scripts/perf/api.ts` (cold + 20 warm, percentiles, sizes, cache status, counts, `incomplete` handling); add `perf:api` to the root `package.json`, satisfies **AC-6**, **AC-10**.
5. Deploy to Netlify (about 15 credits, only once you say so), run `perf:api` on that one route, and check the header against the Vercel fallback too, satisfies **AC-4**, **AC-6**.
6. Add the sign in, redaction and the env example; you create the measure account in the app (email and password, email confirmed by hand); write `scripts/perf/recipe.ts`, `scripts/perf/seed.ts` and `perf:seed`, run it, rerun it to show it changes nothing, satisfies **AC-8**, **AC-9**.
7. Fill the route map and its exclude list for every baseline screen, including the episode mark and unmark pairs with their `finally` and SIGINT restore; add the AC-17 coverage test, satisfies **AC-6**, **AC-7**, **AC-17**.
8. Add the Vitest harness `apps/web/app/api/v1/upstream-calls.test.ts` over the route map with fixture stubs, its `--update` mode and `upstream-ceilings.json`, satisfies **AC-5**.
9. Add `scripts/perf/bundle.ts` and `perf:bundle`, satisfies **AC-11**.
10. Add the development only `[perf] METHOD routeName` log in `apps/mobile/src/lib/api.ts` (behind `__DEV__`), with a test that it is off when `__DEV__` is false, and `scripts/perf/session-count.ts` with `perf:session`, satisfies **AC-14**, **AC-16**.
11. Write `docs/perf/protocol.md` (recording setup, per screen start and end frames, 5 runs, Instruments Hitches steps on the personal Release build, Android `not measured`), satisfies **AC-12**.
12. Run everything: `perf:api` on Netlify, `perf:bundle`, the phone protocol with you on a release build over home Wi-Fi, the recorded session; write `docs/perf/baseline-2026-MM-DD.md` with both ranked lists and the raw JSON beside it, satisfies **AC-13**, **AC-14**.
13. Propose an absolute target per metric; you approve, edit or drop each; write the approved ones into `docs/scope/optimization.md` under O1, satisfies **AC-15**.

## Consequences

**Positive**:
- Every later O feature has a number to beat, measured the same way, and a CI guard for call counts starts with this feature.
- Upstream cost becomes visible on any live answer, which also helps debugging outside the optimization work.

**Negative / tradeoffs**:
- One small production change (the header and the counter) and one deploy before any number exists, about 15 Netlify credits.
- Phone numbers are typed in by hand from recordings, so a run takes about an hour of your time and has frame level noise (about 17 ms at 60 fps).
- The measure account is a real production user; it must be kept, or rebuilt by the seed script, for later comparisons.
- Instruments needs the personal Release build that Xcode can attach to, which stops opening after 7 days.

**Neutral**:
- A new `docs/perf/` folder becomes the living log of before and after numbers.
- Timings stay out of CI by design; only counts (and later sizes) are guarded.

## Follow-up

- [ ] After the report, run `/scope` to promote the findings into numbered O2 onward features, each naming the metric it moves.
- [ ] Expect a finding on function region: Netlify's Free plan runs the functions in Ohio while Supabase sits in `eu-central-1`, so every `db` call crosses the Atlantic. Treat it as a ranked finding, not a fix in O1.
- [ ] Once the header and `docs/perf/` exist, `/sync` should add them to `apps/web/lib/api` docs and the root `AGENTS.md` context list.
