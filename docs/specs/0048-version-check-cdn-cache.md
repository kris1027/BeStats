# 0048. Version check on CDN cached answers

**Date**: 2027-01-02
**Status**: In Progress

Scope feature: [M12. Version check on CDN cached answers](../scope/scope.md) · Beta tier. Amends [0035](0033-mobile-app-expo/0035-mobile-api-v1.md), section `withV1`, step 1.

## Summary

An app that is too old should be told to update, but today Netlify's CDN (the servers that keep ready made copies of answers) can hand it a saved catalog answer without checking its version. From now on the CDN keeps a separate copy for each app version, so an old app can never receive a copy made for a newer one. This takes one extra response header, set in the one wrapper every API route already uses. The app also changes so that a refused version reads "Update BeStats to keep going." wherever a request fails, instead of blaming TMDB or IGDB.

## Context

Every `/api/v1` route except `/config` checks `X-BeStats-App-Version`: 400 when it is missing or malformed, 426 when it is below `MIN_APP_VERSION`. The check runs inside the server function. Public catalog answers are also stored by Netlify's CDN, and a stored answer is served without running the function, so the check is skipped.

Measured on production on 2027-01-02, with `MIN_APP_VERSION` at `0.0.100`:

| Request | Answer |
|---|---|
| `movies/550`, version `0.2.0` | 200, stored |
| `movies/550`, version `0.0.1` | 200 from the CDN, should be 426 |
| `movies/550`, no version header | 200 from the CDN, should be 400 |
| `movies/551`, version `0.0.1`, not stored yet | 426, correct |

Spec 0035 chose not to vary on the header so that a stored success is never an upgrade page. That part holds, because a 426 is `no-store`. The opposite case, a stored success reaching an old app, was left open.

Private `me` and `profiles` answers are `private, no-store`, so their check always runs. An old app therefore behaves unevenly: its library is refused while some titles still open, depending on what other people viewed. This matters once the app is in the stores, when old versions stay on phones you do not control. If a future API change breaks old apps, a stored answer in the new shape could reach an app that cannot read it.

A refused app also explains itself badly. Title pages, season pages and most writes show the server's 426 message. Lists and search say "Couldn't reach TMDB" (or IGDB), and Home rows, title extras, the library and profiles have their own failure lines, so a person is never told that an update would help.

## Requirements

**User stories**:
- As the owner, I want raising the minimum version to apply to every checked route at once, so that I can rely on it when the API changes.
- As a person on a supported version, I want catalog pages to stay as fast as they are now.
- As a person on an outdated version, I want to be told to update, so that I do not think the service is down.

**Acceptance criteria**:
- **AC-1**: On the deployed site, after a supported version has filled a public answer in the CDN, the same URL requested with a version below `MIN_APP_VERSION` answers 426 `upgrade_required` with `no-store`.
- **AC-2**: In the same situation, a request with a missing or malformed version header answers 400 `invalid_input` with `no-store`.
- **AC-3**: A repeat request from the same supported version is still served by the CDN (a CDN hit, as defined in Live check).
- **AC-4**: `withV1` adds the header itself to every success of a public route that runs the version check. No route declares it, so a new route is covered by default.
- **AC-5**: `/api/v1/config` still answers without a version header and carries no variation by version.
- **AC-6**: No status, body or `Cache-Control` value changes for a request that reaches the function, and bearer answers stay `private, no-store` without the new header.
- **AC-7**: `docs/deploy.md` section 13 holds the live check as numbered curl steps, with the dated result of its first run, and section 8 warns what a rollback does to the version check.
- **AC-8**: In the app, every surface that already shows a failure shows `V1_ERROR_MESSAGES.upgrade_required` instead of its usual line when that failure is a 426. Retry buttons and layouts stay as they are, and every other error keeps its current copy.

## Options considered

### Option 1: Cache per app version

Answer with `Netlify-Vary: header=X-BeStats-App-Version`, which makes the version part of the CDN's cache key (what decides whether a stored copy matches a request).

**Pros**:
- One header in one wrapper. The check itself stays in one place.
- Closes the 400 and 426 gaps together.

**Cons**:
- Each version in use fills its own copies, so the hit rate drops while several versions are active.
- The header is specific to Netlify, so a change of host needs its equivalent.

### Option 2: Check in an edge function

A Netlify Edge Function (code that runs before the cache) refuses old versions first.

**Pros**:
- All supported versions share one stored copy.

**Cons**:
- Runs on every API request, stored answers included, and counts toward usage.
- Adds a second runtime and a second place for the check, which can drift from `withV1`.

### Option 3: Check only in the app

The app reads `/api/v1/config` at launch and blocks itself.

**Pros**:
- Gives the clearest message to the person using the app.

**Cons**:
- The server gap stays open, and a build without that code is never blocked.

### Option 4: Accept the gap on purpose

Record that an old app may read stored public catalog data.

**Pros**:
- No work, and no private data is exposed.

**Cons**:
- `MIN_APP_VERSION` stays unreliable for the one case it exists for, a change that breaks old apps.

## Decision

**Chosen option**: Option 1: Cache per app version.

`withV1` sets `Netlify-Vary: header=X-BeStats-App-Version` on every success of a public route that runs the version check.

The app gets no Update screen. Its existing error panels, lines and toasts show `V1_ERROR_MESSAGES.upgrade_required` ("Update BeStats to keep going.") on a 426.

## Rationale

The gap comes from the cache key leaving out something the answer depends on, so the direct fix is to add it to the key. It is also enough on its own. `MIN_APP_VERSION` is a constant that changes only with a deploy, and every Netlify deploy clears the stored answers, so a copy made before the minimum was raised cannot outlive the raise. This holds as long as no route sets `Netlify-Cache-ID`, which opts an answer out of that clearing. None does today.

The extra cost is small because few versions are active at once, and the catalog reads behind the function have their own cache. Option 2 is the runner up, for a day when many active versions hurt the hit rate. Option 3 would only add to a server fix, not replace it.

`Netlify-Vary` was picked over the standard `Vary` because Next.js manages `Vary` itself, and because Netlify recommends its own header for custom rules. The installed Next.js adapter merges the directive into the `netlify-vary` it already sends and keeps its own entries.

The app reuses its error surfaces because the message already exists in core and arrives with every 426; only the surfaces that replace it with their own line need to change. A full screen with a store link is the runner up. It needs a new layout and store listings that do not exist yet.

## Feature design

**Data model sketch**: none. Nothing is stored in Postgres.

**API surface** (no new endpoint; only the headers of these answers change):

| Answer | `Cache-Control` | `Netlify-Vary` from `withV1` |
|---|---|---|
| Public route with the check, success | the route's own value, unchanged | `header=X-BeStats-App-Version` |
| `/config`, success | `public, s-maxage=60`, unchanged | none |
| Any refusal or error, 400 and 426 included | `no-store` or `private, no-store`, unchanged | none |
| Bearer route, success | `private, no-store`, unchanged | none |

The two `extras` routes are public with a `private` cache value. They get the header too, which has no effect, and keeping the rule free of exceptions is worth more than leaving it out.

**App surfaces** (AC-8): one helper beside `ApiError` in `apps/mobile/src/lib/api.ts` returns the update message for an `upgrade_required` error and null for anything else. Each surface below shows that message when there is one, else its current copy. A panel with a title and a description shows the message as its title and drops the description, which would contradict it.

| Area | Surfaces in `apps/mobile/src/features/` |
|---|---|
| Catalog | `catalog-list-screen.tsx` (first page, next page), `landing-section.tsx` |
| Search | `search-screen.tsx` (load, refresh, next page), `filters-sheet.tsx` (genres, platforms) |
| Titles | `title-extras.tsx`, `tracking-gate.tsx` |
| Library | `library-screen.tsx`, `library-grid.tsx` (the footer) |
| People | `profile-screen.tsx`, `profile-library.tsx`, `profile-stat-strip.tsx`, `people-list.tsx`, `people-results.tsx` |
| Account | `account-profile-card.ts`, `delete-account-screen.tsx` |

Surfaces that already show the error's own message (`title-states.tsx`, the tracking, follow and visibility writes) need no change. A failure the app hides on purpose stays hidden.

**Live check** (all GET, never `curl -I`, which sends HEAD), against `https://bestats-app.netlify.app/api/v1/movies/550` in this order:

| Request | Expected |
|---|---|
| The `version` in `apps/mobile/app.json` | 200 |
| The same again | 200 and a CDN hit |
| `0.0.1` | 426, `no-store` |
| No version header | 400, `no-store` |
| `1.0` (malformed) | 400, `no-store` |
| `/api/v1/config` with no version header | 200 |

A **CDN hit** is a `hit` on the `Netlify Edge` or the `Netlify Durable` entry of `Cache-Status`. The `Next.js` entry does not count. A second request can land on another edge server, so repeat it up to five times before calling it a failure. Run the whole list within five minutes, while the stored answer is fresh.

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| Build the cache key | the app version | the `X-BeStats-App-Version` request header, which the app sends from `app.json`'s `version` |
| Name the header in the directive | the header name | `APP_VERSION_HEADER` in `packages/core/src/api/v1/version.ts`, never a second literal |
| Decide whether a route varies | whether it runs the check | `auth` and `skipVersionCheck`, already passed to `withV1` |
| Refuse an old app | the minimum version | `MIN_APP_VERSION` in core |
| Prove a CDN answer | hit or miss | the `Netlify Edge` and `Netlify Durable` entries of the `Cache-Status` response header |
| Tell the person to update | the message | `V1_ERROR_MESSAGES.upgrade_required` in core, chosen by the `upgrade_required` code on `ApiError` |

**Key invariants**:
- A stored answer is served only to requests carrying the exact version value that filled it.
- A 400 or 426 is never stored.
- Whether a route checks the version and whether it varies by version come from the same condition, so they cannot drift apart.
- No `/api/v1` answer sets `Netlify-Cache-ID`.

**Security model**: The version header is a compatibility check, not access control, since any client can send any value. Public catalog data stays public. A client that invents valid versions can force extra function runs, as it already can with invented query values. The limit of 300 requests a minute per IP bounds both.

**Critical test scenarios**:
- Happy path: two live requests with the same supported version, the second a CDN hit, verifies **AC-3**.
- Failure case: after that fill, version `0.0.1` answers 426 and a request with no header or a malformed one answers 400, verifies **AC-1**, **AC-2**.
- Unit, public success: a route with the check carries the directive and its usual `Cache-Control`, verifies **AC-4**, **AC-6**.
- Unit, exemptions: a route with `skipVersionCheck`, a bearer success, a 400 and a 426 carry no `Netlify-Vary`, verifies **AC-5**, **AC-6**.
- App: each surface in the table shows the update message on a 426 and its usual copy on a 502, verifies **AC-8**.

## Build plan

Two thin slices, in line with the Tracer Bullet approach. The server slice stands alone; the app slice has to be in the first store build, because a shipped version cannot gain it later.

1. [x] In `apps/server/lib/api/v1/with-v1.ts`, add the directive, built from `APP_VERSION_HEADER`, to public successes that ran the version check, the 204 branch included. Correct the JSDoc that says nothing varies on the header. Satisfies **AC-4**, **AC-5**, **AC-6**.
2. [x] In `apps/server/lib/api/v1/with-v1.test.ts`, cover the unit scenarios above and keep the existing cache assertions. Satisfies **AC-4**, **AC-5**, **AC-6**.
3. [x] Add the live check to `docs/deploy.md` section 13, and to section 8 the warning that publishing a deploy from before this change reopens the gap and brings back that deploy's minimum version, so the live check is due again. Add the header rule to the `/api/v1` section of `apps/server/app/AGENTS.md`. Satisfies **AC-7**.
4. [x] Add the app helper and use it on every surface in the table, with tests. Add the rule to `apps/mobile/AGENTS.md`, so a new error surface follows it. Satisfies **AC-8**.
5. [x] Check the app on the simulator: run it with `version` in `app.json` set to `0.0.1` against the local server, walk the surfaces, then put the version back. Satisfies **AC-8**.
6. [ ] After the merge, ask the owner, then deploy to production (15 of 300 monthly credits). Satisfies **AC-1**, **AC-2**, **AC-3**.
7. [ ] Run the live check and record its dated result in `docs/deploy.md`. Satisfies **AC-1**, **AC-2**, **AC-3**, **AC-5**, **AC-7**.

If step 7 still serves an old version from the CDN, keep M12 open and return to this spec with Option 2, rather than patching around it. A local run has no CDN, so it cannot stand in for step 7.

## Consequences

**Positive**:
- Raising `MIN_APP_VERSION` takes effect on every checked route as soon as the deploy is live.
- New public routes are covered without anyone remembering.
- An outdated app says what to do instead of blaming the catalog.

**Negative / tradeoffs**:
- The first request per URL from each version runs the function, so pages are a little slower right after a release until the CDN fills again.
- The rule depends on Netlify and on its Next.js adapter merging the directive. Unit tests cannot see either, so rerun the live check after an adapter or host change.
- With no Update screen, an outdated app repeats the message on each failing surface, with no store link and a Retry that cannot help. Pages saved on the phone can still show for up to 24 hours.
- Publishing a deploy from before this change reopens the gap.

**Neutral**:
- No database migration is needed, and the header can be removed by reverting its commit and deploying.
- `pnpm perf:api` sends the app's own version, so its first run after a version bump starts with a colder CDN.
