# Verify: Performance baseline and targets · spec 0037 · updated 2026-11-29
_Steps derived from spec 0037 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Build note: Next.js 16.3.5 fills every `use cache` read in a clean async context, so the live header can't see TMDB or IGDB calls. Following build plan step 2's fallback, the header carries `db` and `auth` only, and the catalog counts come from the fixture harness (`upstream-calls.test.ts`).

## UI / manual
- [ ] On the phone (development build), open Home, a show and Search with Metro open → one `[perf] GET <route pattern>` line per call, never an ID or a query string → AC-14
- [ ] On a release build (EAS `preview` or personal Release), use the same screens with the Metro or device console attached → no `[perf]` line appears → AC-14, AC-16
- [ ] Use Home, a show, a season, an episode mark, Library and Search on the release build → every screen looks and behaves as before (no body, status or cache change) → AC-16
- [ ] Follow `docs/perf/protocol.md` once end to end → every screen has a start frame and an end frame you can find in the recording, and the Instruments steps give a hitch ratio → AC-12

## Commands
- [ ] `curl -sI -H 'X-BeStats-App-Version: 1.1.0' https://bestats-app.netlify.app/api/v1/shows/1396` → `server-timing: db;dur=0;desc="0", auth;dur=0;desc="0"`, with no path, ID or token in it → AC-1
- [ ] `curl -sI https://bestats-app.netlify.app/api/v1/shows/1396` (no version header) → 400 and the same header with zeros → AC-1
- [ ] `curl -sI -H 'X-BeStats-App-Version: 1.1.0' -H 'Authorization: Bearer a.b.c' 'https://bestats-app.netlify.app/api/v1/me/titles?ids=tv:1396'` → 401, `private,no-store`, and the header with zeros → AC-1
- [ ] Repeat the first command within a minute → `Cache-Status` shows `"Netlify Durable"; hit` and the same header replayed → AC-4 (Netlify)
- [ ] The same check against the Vercel host → blocked while Vercel's account is blocked; record it as blocked → AC-4 (Vercel)
- [ ] With the measure account signed in, `curl` a `me` route with its real token → `db` and `auth` above 0 (the token check and at least one query) → AC-1, Value sourcing (header)
- [ ] `pnpm --filter @bestats/web exec vitest run lib/perf` → the format, zeros, concurrency (two parallel requests keep their counts apart) and auth or db split by path pass → AC-1, AC-3
- [ ] `pnpm --filter @bestats/web exec vitest run app/api/v1/upstream-calls.test.ts` → 30 pass with no network; lower one ceiling in `upstream-ceilings.json` below its count → that route fails; restore it → AC-5, Value sourcing (ceilings)
- [ ] `pnpm perf:ceilings` → rewrites `upstream-ceilings.json`; `git diff` shows only reviewed count changes → AC-5
- [ ] `pnpm --filter @bestats/web exec vitest run app/api/v1/perf-route-map.test.ts` → passes; add an empty `app/api/v1/dummy/route.ts` → fails naming `dummy`; remove it → AC-17
- [ ] `PERF_API_BASE=https://bestats-app.netlify.app pnpm perf:api --only shows.1396 --no-write` → a table with cold, p50, p95, wire and decoded bytes, counts and CDN hits per route, and `docs/perf/raw/<date>-api.json` saved → AC-6, Value sourcing (p50, p95, cold, wire bytes, decoded bytes, CDN status)
- [ ] Compare `wire` and `decoded` in that table → wire is smaller (brotli or gzip on the wire), decoded matches the body's byte length → Value sourcing (wire and decoded bytes)
- [ ] `PERF_API_BASE=http://localhost:3000 pnpm perf:api --only shows.1396 --no-write` with `pnpm dev` running → the table prints and "Local run: numbers are a check only and are not saved", no file written → key invariant (local numbers never in a report)
- [ ] Point `PERF_API_BASE` at a host that refuses (for example a stopped local server) → every route `incomplete`, `p50` and `p95` print `-` → AC-10
- [ ] `pnpm perf:seed` on the new measure account → writes sent above 0; run it again → `Writes sent: 0 (already seeded)` → AC-9, Value sourcing (titles to add)
- [ ] `pnpm perf:api` (full map) on Netlify → every route listed, both `me.episodes.put.mark` and `.unmark` groups present; afterwards season 1 of show 1416 has the same marks as before → AC-6, AC-7, Value sourcing (the episode to mark)
- [ ] Start `pnpm perf:api`, press Ctrl+C during `me.episodes.put` → "Interrupted: unmarking the episode before exit."; season 1 of show 1416 has the same marks as before → AC-7
- [ ] `grep -iE "eyJ|Bearer |@|$PERF_ACCOUNT_EMAIL" docs/perf/raw/*.json` → no match (no token, email or user ID) → AC-8
- [ ] `pnpm perf:bundle` → Hermes bundle bytes printed and `docs/perf/raw/<date>-bundle.json` saved; `npx expo-atlas .expo/atlas.jsonl` in `apps/mobile` opens Atlas → AC-11
- [ ] Save a Metro log of a 5 minute session and run `pnpm perf:session <file>` → calls per route printed and `docs/perf/raw/<date>-session.json` saved → AC-14, Value sourcing (calls per session)
- [ ] Open `docs/perf/baseline-<date>.md` → build, network, where the scripts ran, every number, the speed and cost lists, raw JSON beside it → AC-13 (after the baseline run)
- [ ] Open `docs/scope/optimization.md` O1 → one approved, edited or dropped target per metric → AC-15 (after you approve them)
- [ ] `git diff main -- apps/web/app apps/mobile/src/screens apps/web/app/privacy apps/web/app/terms packages/core/src/legal docs/store-privacy-labels.md` → no change to any answer body, screen or legal text → AC-16

## Acceptance-criteria coverage
- AC-1: header curls, the 401 and 400 checks, the real token check, `lib/perf` tests (live entries are `db` and `auth`, by the build plan step 2 fallback)
- AC-2: the zeros checks; the documented undercount now covers all catalog calls, which come from the harness
- AC-3: the `lib/perf` concurrency test
- AC-4: the Netlify CDN replay check; Vercel blocked
- AC-5: the harness run and the lowered ceiling check, `perf:ceilings`
- AC-6: the `perf:api` runs, wire and decoded bytes
- AC-7: the full run's mark and unmark pairs, the Ctrl+C check
- AC-8: the raw JSON grep
- AC-9: the seed run twice
- AC-10: the refusing host check
- AC-11: `perf:bundle` and Atlas
- AC-12: the protocol walk through
- AC-13: the baseline report (pending)
- AC-14: the development and release log checks, `perf:session`
- AC-15: the targets in the scope (pending)
- AC-16: the release build screen check, the diff check
- AC-17: the coverage test and the dummy route check
