# scripts/perf

The performance tools from spec 0037 ([docs/specs/0037-performance-baseline-targets](../../docs/specs/0037-performance-baseline-targets/index.md)), scope feature O1 ([docs/scope/optimization.md](../../docs/scope/optimization.md)). Results live in `docs/perf/`: one `baseline-<date>.md` report per run, with its raw JSON in `docs/perf/raw/<date>-*.json`.

## Commands (repo root)

- `pnpm perf:api`: times every route in `routes.ts` on `PERF_API_BASE` (one cold request, then 20 warm ones in a row) and saves `docs/perf/raw/<date>-api.json`. `--only <name prefix>` limits the reads, `--no-write` skips the episode mark and unmark pairs. A local base (`localhost`, `127.0.0.1`, `[::1]`) prints the table but saves nothing.
- `pnpm perf:seed`: builds the measure account's library from `recipe.ts` through `/api/v1`, writing only what is missing (a second run sends 0 writes).
- `pnpm perf:bundle`: runs `npx expo export --platform ios` in `apps/mobile`, saves the Hermes bundle bytes to `docs/perf/raw/<date>-bundle.json`, and leaves `apps/mobile/.expo/atlas.jsonl` for `npx expo-atlas` (the `expo-atlas` dev dependency).
- `pnpm perf:ceilings`: reruns the fixture harness `apps/web/app/api/v1/upstream-calls.test.ts` in update mode and rewrites `upstream-ceilings.json`; review the count changes in the diff.
- Root `pnpm typecheck` also checks this folder (`tsc -p scripts/perf`).

## Files

- `api.ts`, `seed.ts`, `bundle.ts`: the commands above. `lib.ts`: env loading, sign in, redaction, the timed request, `Server-Timing` parsing, percentiles, raw file writes. `recipe.ts`: the fixed TMDB and IGDB IDs of the seeded library. `routes.ts`: the route map per baseline screen, plus the exclude list with a reason per route.
- Tests sit in the web app so Vitest runs them: `apps/web/lib/perf/*.test.ts` (helpers, recipe) and `apps/web/app/api/v1/perf-route-map.test.ts`.
- The counter behind the header is `apps/web/lib/perf/upstream-count.ts`: a request scoped `AsyncLocalStorage` that `withV1` opens and writes as `Server-Timing` on every `/api/v1` answer, counting the bearer Supabase fetches as `db` or `auth` by URL path.

## Rules

- Every route file under `apps/web/app/api/v1/` is either in the route map or on its exclude list; `perf-route-map.test.ts` fails otherwise, so a new route needs one or the other.
- Live `Server-Timing` carries `db` and `auth` only: Next.js 16.3.5 fills `use cache` reads outside the request's store, so TMDB and IGDB counts come only from the fixture harness and its ceilings.
- A timing number in a report comes only from live Netlify. Local runs check a fix and are never saved.
- Credentials live only in `scripts/perf/.env.perf.local` (gitignored; placeholders in `.env.perf.example`). The scripts sign in as the dedicated measure account with the publishable key, never a service role key, keep the token in memory, and redact it from any error. No token, email or user ID goes into the raw JSON or a report.
- The scripts only read, apart from the seed and the episode mark and unmark pairs, which end every run (a failure or Ctrl+C included) with the account's marks as they were.
- Known gap: a check run on the day of a committed baseline saves over its raw file; restore it with `git checkout`. O2 in the optimization scope fixes this.

_Drafted by /sync from the introducing change, worth a quick human pass._
