# Review, feat/people-search-profile-pages (spec 0044), 2026-12-24

**Reviewed by**: Sonnet 5.6 (reviewed in a fresh context)
**Scope**: 74 files, branch vs main (merge base 32c6ebd3, plus the uncommitted tick in docs/scope/social.md)
**Verdict**: Blocked

## Summary
The change adds People search, profile pages, two bearer routes, a shared placement path for another person's library, and an hourly lookup cap. The access rules, the response shapes, the no timestamp rule and the app states are careful and well tested. The headline problem is the cap itself: any signed in user who calls the database REST API directly can look up as many usernames as they like. I reproduced this on the local stack.

## Blockers
### 🔴 The lookup cap can be bypassed with direct requests, `supabase/migrations/20261223110000_profile_lookup_cap.sql:74` (same code at `supabase/schemas/05-functions.sql:1275`)
**Problem**: A signed in user who calls the database API directly, not the app's route, can avoid having a lookup counted and still learn whether it found a profile. Reproduced on the local stack. The exact method is left out here because this repository is public.
**Why it matters**: This breaks AC-14 ("Lookups that find nothing count too") and lets a script sweep usernames past the cap. The migration is recorded as already on production (not probed). The app's own route is not affected.
**Suggested fix**: A new migration (the applied one must not be edited) that settles the count before any answer can be read. That needs a digest of the name kept for a short time, which AC-16 forbids today, so it needs the owner's decision. Test it through the real REST API, since pgTAP cannot catch it.

## Minor
### 🟡 Your own profile page stays stale after your own writes, `apps/mobile/src/features/tracking/tracking.ts:248`
**Problem**: A write invalidates `titles`, `season`, `library` and the Account counts, but nothing under `peopleKeys`. A profile screen stays mounted under a pushed title page.
**Why it matters**: Open your own profile from Account, tap a card, change its state or score, go back: the cards, scores and counts are the old ones until a pull to refresh. AC-6 says your own profile's pages match your Library tab.
**Suggested fix**: After a write, invalidate your own library pages under `peopleKeys.library(ownUserId)`. These reads do not count toward the cap. Leave the profile lookup key alone so no lookup is spent without the user asking.

### 🟡 A profile library opened offline shows a skeleton with no end, `apps/mobile/src/features/people/profile-library.tsx:100`
**Problem**: `waiting = query.isPending || ...` includes a paused query. The profile screen and the People row treat paused with no data as a failure (`profile-screen.tsx:129`), but the library under it does not. The case is reachable: the profile is cached from search, the connection drops, then you open the page or switch type.
**Why it matters**: AC-12 asks for an error panel with Retry on failure. The list only recovers when the connection returns.
**Suggested fix**: Treat `query.isPending && query.isPaused` as failed, as the two places above do, and add a test.

## Nits
- ⚪ `apps/server/app/privacy/page.tsx:92`, "We never record the name you looked up" may be too strong: the name is part of the request path `/api/v1/profiles/{username}`, which a hosting provider's access logs may keep. Not verified against Netlify.
- ⚪ `apps/server/lib/tracking/library-lists.ts:728`, if access is lost between a past the end read and its count call, the answer is 500 instead of 404, because the count error code is dropped. A very small window.
- ⚪ `docs/store-privacy-labels.md:5`, AC-19 says this file stays as it is, but its record line changed. The new wording is correct, so only the spec sentence is off.

## Strengths
- Who sees what is decided in one place in the database. The library route takes the viewer from the token only, every `profile_*` call checks access again, and a refusal is 404 rather than an empty page.
- Missing, blocked and not chosen accounts give the same body, status and cache header. Response contracts carry no timestamp, community rating or viewer state, and limited and blocked views leave fields out instead of sending null.
- Splitting row reading from placement is a clean way to keep a profile and the owner's Library in step, with the owner path's behaviour unchanged.
- People data is kept out of the persisted cache and under the private root, so sign out wipes it. The app never retries a 429 and does not refetch a lookup on reconnect.
- Route and screen tests cover the access views, the catalog outage, lost access and the loop guard.

## Test coverage
Good for server placement, access mapping, error mapping, logs and the app states. The gap that matters is at the REST layer: nothing calls `find_profile` through the REST API, so the blocker above passes every suite. The offline library state and the refresh of your own profile after a write are untested.

Checks run on this branch: `pnpm typecheck` passed; `pnpm lint:ci` passed (740 files); `pnpm test` passed (core 1133 passed and 1 skipped, server 1206, mobile 878, with a Jest warning about a worker that did not exit cleanly); `pnpm test:db` passed (23 files, 814 tests). Not run: `pnpm build`, `pnpm api:local`, the simulator, anything against production.

Not covered: line by line reading of the new test files other than the server route test and pgTAP 270, the parity test `profiles.local.ts` beyond its setup, and a measured timing comparison between hidden and missing accounts (from the code the difference is a couple of index lookups, and `username_available` already tells whether a name is taken).

## How each finding was settled

- **Lookup cap bypass** (blocker): accepted by the owner on 2026-12-24, with no code change. It reveals only whether a profile is visible to the caller, and `username_available` already answers whether a name is taken. Written down in spec 0044 (AC-14, Security model, Consequences, Follow-up) and `supabase/AGENTS.md`.
- **Stale own profile**: fixed. `useTrackingWrite` marks your own profile pages old through `invalidateOwnProfileLibrary`, and the header takes the newer counts from `useProfileSummary`. Neither spends a lookup.
- **Endless skeleton offline**: fixed. A first library load paused offline shows the error with Retry, and loads by itself once the connection is back.
- **Nits**: left as they are.
