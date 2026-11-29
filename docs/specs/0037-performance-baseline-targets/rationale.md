# 0037. Performance baseline and targets: rationale

## Context

The optimization scope ([docs/scope/optimization.md](../../scope/optimization.md)) starts a speed and cost pass over what users actually run: the Expo app, the `/api/v1` routes behind it and the Supabase queries those routes make. Its build approach is Measure first, so nothing may be optimized until a baseline exists and you have approved a target per metric. The website is off in production (403 since 2026-11-21), so the phone and its API are the only real surfaces.

Today the system cannot report its own cost. `tmdbRequest` and the IGDB client log only failures, `withV1` sets only `Cache-Control`, and catalog reads sit behind `use cache`, so one `/api/v1` answer may make zero or many upstream calls depending on cache state that is invisible from outside. Public answers are also cached by the CDN (`s-maxage`), so a timing from outside may be a CDN hit, a warm function or a cold function, and the number means nothing unless that is recorded.

The scope fixes several constraints: numbers come only from a release build on a real iPhone and from live Netlify; no monitoring or analytics service may be added (no new processor, so the legal pages and store answers stay as they are); Netlify credits are limited (a deploy costs about 15 of 300); a caching or header change must behave the same on Netlify and Vercel; timings are too noisy for CI, while counts and sizes can be guarded there. `me` routes need a signed in user, and the developer's own history must not be disturbed by measurement writes.

The functions run in Ohio on Netlify's Free plan while Supabase runs in `eu-central-1`, so the baseline is likely to show cross ocean database time. This spec only has to make that visible.

## Options considered

### Option 1: Request scoped counters with a `Server-Timing` header, plus scripts and a written phone protocol

The API counts TMDB, IGDB and Supabase calls per request in an `AsyncLocalStorage` store opened by `withV1` and returns them in the standard `Server-Timing` header on every answer. Node scripts time the live API and seed a dedicated account; a Vitest harness counts cold calls from fixtures for CI; the phone is timed from screen recordings and Instruments by a written protocol.

**Pros**:
- Live counts include real cache behavior, and the same counter feeds a deterministic CI guard.
- `Server-Timing` is a standard header that passes through both CDNs and leaks no data.
- No new service, no new processor, no release build changes.

**Cons**:
- A production code change and a deploy are needed before the first number.
- Whether the store reaches inside `use cache` scopes must be proven on the real runtime (build plan step 2).
- Phone numbers depend on careful manual frame counting.

### Option 2: Fixture harness only, no production change

Count calls only in Vitest with stubbed `fetch`, and time the live API from outside without counts.

**Pros**:
- Zero production risk and no deploy.
- Fully deterministic.

**Cons**:
- Shows only cold cache worst cases; the real cost after caching, which drives credits, stays unknown.
- The cost ranking would rest on a guess about cache hit rates.

### Option 3: A hosted monitoring or APM service

Add a performance monitoring SDK to the API and the app and read the numbers from its dashboard.

**Pros**:
- Continuous numbers from real users, traces per request, launch times without manual counting.

**Cons**:
- A new processor: `PROCESSORS`, `/privacy`, `/terms` and the store answers would all change, which the scope rules out.
- A runtime SDK in the release app changes the very thing being measured, and costs money or quota.

### Option 4: In app timing marks for the phone numbers

Record `performance.now()` marks in the app (JS start, first Home content, screen ready) and show them on a hidden screen.

**Pros**:
- Precise and repeatable without frame counting.

**Cons**:
- Ships measurement code in release builds and needs a definition of "ready" in code for every screen.
- Misses native launch time before JS starts, which a recording captures.

## Rationale

Option 1 is the only one that answers both scope questions, speed and cost, from live behavior without adding a processor. Cost on Netlify is driven by what happens after caching, so a cold only fixture count (Option 2) would rank routes by a number users never hit; it stays in Option 1 anyway, as the cheap CI guard the scope asks for. Option 3 is ruled out by the no new processor guardrail, and Option 4 trades a little manual work for permanent code in the release app and a blind spot before JS starts.

A request scoped store rather than a module level counter is what keeps counts correct when one warm function serves concurrent requests. Counting each retry attempt matches what the upstream actually bills and rate limits. The biggest risk is that `use cache` runs its body outside the request's async context; step 2 of the build plan proves it before anything else depends on it. If it fails, the live header keeps only the counts made outside the cache and the fixture harness supplies upstream counts, which loses live cache hit rates but keeps the feature moving. A CDN hit replays the header from its fill, so the cost ranking uses only samples the CDN missed or bypassed (cross check finding, 2026-11-29).

The sampling (cold first hit plus 20 warm, sequential) balances a usable p95 against TMDB limits and credits, and recording the CDN cache status per sample keeps a CDN hit from being read as a fast function. A dedicated, script seeded measure account keeps your history untouched and makes the library reproducible for every later before and after run. Absolute targets per metric give each later fix a clear pass or fail, and two separate ranked lists keep milliseconds and credits from being forced into one arbitrary score.

### Recommendations made while writing

- **Counter placement**: in `withV1` plus the three fetch points, rather than a `fetch` monkey patch, because it counts only the calls that matter and keeps Next's own fetches out. Runner up: patching global `fetch` in the route runtime.
- **Retries count**: yes, one per attempt. Runner up: one per logical read, which would hide retry storms.
- **Supabase counting**: a `global.fetch` wrapper on the bearer clients only (the only ones `/api/v1` uses), inside the skew retry, with Auth calls split out as `auth` so token checks are not confused with queries. Runner up: Postgres `pg_stat_statements`, which needs a dashboard and is not per request.
- **Calls per session**: a `__DEV__` only request log during one recorded session, since call counts (unlike timings) do not depend on the build type. Runner up: a static map from screen code, which misses refetches.
- **Script runtime**: Node's type stripping with `fetch` and `@supabase/supabase-js`, as `pnpm tokens` already does. Runner up: `tsx`, a new dependency for no gain.
- **Harness assertions**: today's counts as ceilings, so a regression fails now and later fixes only tighten them. Runner up: record only, which leaves O1 with no guard at all.
