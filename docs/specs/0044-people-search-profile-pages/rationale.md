# 0044. People search and profile pages: rationale

Decision record for [index.md](index.md). `/develop` builds from `index.md` and skips this file.

## Context

Spec 0042 put every Social rule in Postgres: `get_profile` decides, per viewer, between the full view, the limited view, the blocker's view and not found, and `profile_movies`, `profile_shows` and `profile_games` hand over another user's library rows without a single time. Spec 0043 let users choose Public or Private and updated the legal pages. Nothing in the app or on the server reads any of it yet. S4 is the first slice where one user's data reaches another person's screen, which is why it carries the GA tag.

The forces at play:

- **Placement must match.** A library page is not stored. It is worked out per request from the user's rows and the catalog's dates (AGENTS.md section 9), and the owner's loaders hold rules learned over many specs: the 500 title ceiling, Up next order, the game release gate, the catalog down behaviour. A profile that placed a title differently from its owner's own Library would be a visible bug and a quiet source of drift.
- **The database returns less than the owner path reads.** The profile functions give a season summary (the furthest watched episode, rating sum and count) instead of every episode mark, and no timestamps. Anything the owner card draws from a timestamp, such as a game's Started or Finished month, cannot appear.
- **Lookups reveal accounts.** Exact matching already rules out listing users, but an unlimited lookup lets a script test guessed names and learn who has a public profile. 0042 left a rate limit for this slice to decide, and the server runs as stateless Netlify functions, so memory held in one function call does not limit the next.
- **Mobile first, existing UI.** The app is the product, the design reference is the shipped app (AGENTS.md section 3), and a screen with no precedent needs its layout approved in its plan.

Compliance scope: GDPR. Viewing history, ratings and the social graph are personal data. A new log, however small, is a new processing record that `/privacy` should describe.

## Options considered

### Option 1: Share the placement, swap the row source

The existing library loaders read rows through a small row source: the owner source keeps today's RLS table reads, and a profile source reads 0042's `profile_*` functions for a given user ID. `readProfileLibraryPage` runs the same placement and attaches the owner's rating to each entry.

**Pros**:
- One code path places every library page, yours or anyone's, so they cannot drift.
- Each future rule change lands once.
- Your own profile can be tested for parity against `/me/library`.

**Cons**:
- Refactors working, well tested loaders. A slip there breaks your own Library.
- The seam must carry two row shapes (full history and season summaries).

### Option 2: A separate profile placement module

A new `lib/social/profile-library.ts` reads the `profile_*` functions and places pages with its own code, calling core's `classifyShow` and rating helpers directly.

**Pros**:
- Leaves the owner loaders untouched.
- The profile path can be written for its own simpler row shapes.

**Cons**:
- The ceiling, ordering, release gate and catalog down handling are copied, and copies drift.
- Twice the tests for the same rules.

### Option 3: Place pages in the app

The server returns raw profile rows plus catalog dates, and the app places pages with core's pure functions.

**Pros**:
- The server stays thin.

**Cons**:
- Ships the season summaries to the phone, which 0042 kept on the server on purpose (data minimisation).
- Moves placement off the server, unlike every other library page, and makes each page a large download.

### Rate limit options (sub decision)

- **Postgres cap through `find_profile` (chosen)**: works across stateless functions and direct RPC calls, same pattern as 0042's follow cap. Costs a migration, a closed table and a definer function.
- **No limit yet**: nothing to build, but the GA slice ships with an open enumeration path.
- **Netlify edge rate limit by IP**: config only, but it limits per IP, not per user, and a direct RPC call to Supabase skips it.

## Rationale

Option 1 wins on the force that matters most: placement must match. Option 2's copies would start equal and drift the first time a library rule changes. A profile that shows a title on the wrong page is exactly the kind of bug no one notices until a user does. The cost is a careful refactor, and it is covered: `/me/library` already has tests that must stay green unchanged while the seam goes in (Build plan step 5). Option 3 was ruled out by 0042's own decision to keep season summaries on the server.

The cap lives in Postgres for the same reason 0042 put the follow cap there: any signed in user can call the database directly with their own token, so a limit in the route alone would only stop people using the app. Revoking `get_profile` from `authenticated` makes `find_profile` the single door, which means profile opens and refreshes count too. 300 an hour is far above what a person typing names reaches, and the lookup's answer seeds the profile screen so that opening it costs nothing extra. The owner chose no lock, so lookups never wait on each other. A small overshoot under a burst is fine for abuse control, unlike the follow cap, which is a promise. The code review of 2026-12-24 found that a caller who goes to the database directly can avoid being counted; the owner accepted that for the same reason (`index.md`, Security model).

The card rules follow the owner's choices: only the owner's score, never a community fallback, so a number on someone's profile always means what they gave it (AGENTS.md section 9 keeps the two visibly distinct, and here the community one is simply absent). Dropping the game month line follows from 0042 returning no time.
