# Plan: performance baseline and targets (O1, spec 0037)

## Goal

Build the measuring tools spec [0037](../docs/specs/0037-performance-baseline-targets/index.md) decides, so you can record a baseline and approve a target per metric. Nothing changes for the user.

## Inspected code

- `apps/web/lib/api/v1/with-v1.ts`: the one wrapper every route uses; its early returns (version 400 and 426, bearer 401, input 400), the 204, the success and the catch all come out of one `handle` function, so the header can be added in one place around it.
- `apps/web/lib/tmdb/client.ts` (`tmdbRequest`, one `fetch` per attempt, retries on 429 and 5xx), `lib/igdb/client.ts` (`attempt`), `lib/igdb/token.ts` (`fetchToken`).
- `apps/web/lib/supabase/bearer.ts` (`verifyBearer` builds the one client, `withJwtSkewRetry(fetch)`): every `me` call's `db` and `auth` traffic passes through that fetch.
- `apps/web/app/api/v1/test-kit.ts`, `routes.test.ts`, `lib/api/v1/with-v1.test.ts`: the test patterns to follow. TMDB and IGDB fixtures live in `lib/tmdb/__fixtures__` and `lib/igdb/__fixtures__`.
- `apps/mobile/src/lib/api.ts` (`apiRequest` and `send`) and the callers in `catalog.ts`, `shows.ts`, `tracking.ts`, `library.ts`, `movies.ts`: the route list for the route map.
- Root `package.json` (scripts run with Node type stripping, like `pnpm tokens`), `.gitignore` (`.env*` already ignored).

## Skills used

`develop`; `supabase` for the counting fetch on the bearer client; `next-dev-loop` for checking the header in `next dev`; `vercel-react-native-skills` and `react-native-best-practices` when writing the protocol and reading the findings. No schema change, so no Postgres skill.

## Decisions and assumptions

- The spec settles every load bearing choice; this plan only orders the work.
- The counter is `AsyncLocalStorage` in `apps/web/lib/perf/upstream-count.ts`. Next.js does not need to know about it.
- `routeName` for the mobile `[perf]` log is the path with every numeric or ID segment replaced by its pattern (`/api/v1/shows/[id]`), derived from the path string in `apiRequest`, so no caller changes.
- Local runs against `pnpm dev:docker` only prove the tools work. No local number goes into a report (spec key invariant).

## What this run builds, and where it stops

Code I can build and check here: spec build plan tasks 1 to 4, 7 to 11, and the code half of task 6 (sign in, redaction, recipe, seed script).

Steps that need you, where I stop and ask:

1. Task 5: the Netlify deploy (about 15 credits) and the Vercel check. I ask before deploying.
2. Task 6: you create the measure account in the app and confirm its email, and fill `scripts/perf/.env.perf.local`. Then I run `perf:seed` twice.
3. Task 12: the phone protocol on a release build, and the 5 minute recorded session.
4. Task 13: you approve, edit or drop each proposed target.

## Expected files

New:
- `apps/web/lib/perf/upstream-count.ts` and `upstream-count.test.ts`
- `apps/web/app/api/v1/upstream-calls.test.ts`, `apps/web/app/api/v1/upstream-ceilings.json`
- `scripts/perf/routes.ts`, `api.ts`, `seed.ts`, `recipe.ts`, `session-count.ts`, `bundle.ts`, `lib.ts` (sign in, redaction, env), `routes.test.ts` (AC-17 coverage, run by the web Vitest config), `.env.perf.example`
- `docs/perf/protocol.md`, later `docs/perf/baseline-<date>.md` and `docs/perf/raw/`

Changed:
- `apps/web/lib/api/v1/with-v1.ts` (store around `handle`, header on every answer) and its test
- `apps/web/lib/tmdb/client.ts`, `lib/igdb/client.ts`, `lib/igdb/token.ts`, `lib/supabase/bearer.ts` (one count per attempt)
- `apps/mobile/src/lib/api.ts` (`__DEV__` only `[perf]` line) and its test
- Root `package.json` (`perf:api`, `perf:seed`, `perf:session`, `perf:bundle`)
- Spec 0037 status line, the spec build plan ticks, and the O1 milestone boxes in `docs/scope/optimization.md`

## Requirements

AC-1 to AC-17 of spec 0037, unchanged.

## Security considerations

- The header carries only four names, counts and summed ms: no endpoint, ID, token or user data.
- Counting is wrapped so a failure is swallowed and never changes an answer.
- No `Cache-Control`, status or body changes; `me` stays `private, no-store`.
- Scripts use the publishable key and the measure account's own session (RLS applies), never a service role key. Credentials live only in the gitignored `scripts/perf/.env.perf.local`; the token stays in memory and is redacted from any printed error; raw JSON holds no email, token or user ID.
- The `[perf]` log runs only under `__DEV__`, prints the route pattern and never an ID, and is stripped from release builds.
- No new processor, so `/privacy`, `/terms`, `PROCESSORS` and the store answers stay as they are.

## Acceptance criteria

Spec 0037 AC-1 to AC-17. This run closes AC-1 to AC-3, AC-5, AC-8 (code), AC-9 (code), AC-10, AC-11, AC-12, AC-14, AC-16, AC-17, and AC-6 and AC-7 locally. AC-4, AC-6 and AC-7 live, AC-13 and AC-15 wait for the steps that need you.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (new counter, header, harness and coverage tests, plus the existing route tests unchanged apart from header assertions), `pnpm build` (server code changes).

## Manual test steps

1. Run `pnpm dev:docker`, then `curl -sI -H 'X-BeStats-App-Version: 1.0.0' localhost:3000/api/v1/shows/1396`. Expect a `Server-Timing` header with `tmdb;dur=...;desc="N"` where N is above 0 on the first call.
2. Run the same command again. Expect `tmdb` `desc="0"` (cache hit).
3. Run `curl -sI localhost:3000/api/v1/shows/1396` with no version header. Expect 400 and the header with all zeros.
4. Run `curl -sI -H 'X-BeStats-App-Version: 1.0.0' localhost:3000/api/v1/me/library`. Expect 401 and the header with zeros.
5. Run `PERF_API_BASE=http://localhost:3000 pnpm perf:api` with the local env file. Expect a table with cold, p50, p95, sizes and counts per route, and a raw JSON file (a local check only, not a baseline).
6. Run `pnpm perf:bundle`. Expect the Hermes bundle bytes printed and a raw JSON file.
7. Save a short Metro log with a few `[perf]` lines and run `pnpm perf:session <file>`. Expect a count per route.
