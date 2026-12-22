# 0045. Your own profile card

**Date**: 2026-12-22
**Status**: In Progress

Scope feature: [S3. Your own profile card](../scope/social.md) · Beta tier

## Summary

The top of the Account tab becomes a card that shows you what others see of your profile: your username, a Public, Private or "Not shared yet" badge, your follower and following counts, and four tracking counts (movies watched, episodes watched, shows tracked, games finished). The counts come from a new database function, `my_profile()`, that runs the very same counting code other people's lookups use, so the two can never disagree, and it is not limited by the hourly lookup cap S4 adds. S3 builds the header and stat strip that S4's profile page will reuse, so S3 ships before S4, and the card is display only until S4 adds the page it would open.

## Context

S1 (spec 0042) gave every account a profile others may see, and S2 (spec 0043) let each user choose Public or Private. Nothing in the app yet shows a user what that choice exposes. The Account tab opens with a plain identity row (the username, or the email while no username exists, with the email under it), then the username field and the Profile visibility switch.

The counts a visitor would see are worked out by `get_profile` (spec 0042): approved followers and following, movies with a watch mark, watched regular episodes (season 0 excluded, untracked shows included), tracked shows and finished games. Those rules already match AGENTS.md section 9; a second copy of them would be a second place to keep in step.

Two forces shape the read path. First, spec 0044 (S4) revokes `get_profile` from the `authenticated` role and makes `find_profile` the only client path to a profile, with a cap of 300 lookups an hour logged in Postgres. A card that read itself through `find_profile` would spend that budget every time Account opened. Second, the follow tables have no client grant at all (AGENTS.md section 11), so the owner cannot count their own followers from the app's bearer client; any follow count has to come from a `security definer` function.

S4 is in progress but not built; its spec plans a `profile-header.tsx` and a stat strip. The owner chose to build S3 first, so S3 creates those shared pieces and S4 reuses them. Platform: the Expo app (`apps/mobile`) with one new `/api/v1` route on the server (`apps/server`), one contract in `packages/core`, and one function in `supabase/`. Compliance scope is GDPR, but nothing here shows one person's data to another: the card is the owner's own data, shown only to them.

## Requirements

**User stories**:
- As a signed in user, I want to see my profile the way others see it, so that I know what my Public or Private choice exposes.
- As a signed in user, I want my counts to update after I mark something, so that the card never looks out of date.
- As a user who has not chosen Public or Private yet, I want the card to tell me nobody can find me, so that I understand why the choice below matters.

**Acceptance criteria**:
- **AC-1**: Signed in with a username, the first section of Account is the card: the username, the visibility badge, follower and following counts, one row of four stats with short visible labels (Movies, Episodes, Shows, Games; spoken in full as movies watched, episodes watched, shows tracked, games finished), and the email as a secondary line under the username when the account has one. It replaces today's name and email texts; the username never appears twice at the top. Sign out stays a row in the same section, directly below the card. The username field, Profile visibility and the rows below keep their place and behaviour.
- **AC-2**: The six counts equal `get_profile`'s row for the same user at the same moment (AGENTS.md section 9: specials excluded from episodes, untracked shows' episodes included, only approved follows counted). They are the numbers a full view visitor sees on S4's page.
- **AC-3**: The badge reads Public when the saved visibility is public and chosen, Private when private and chosen, and "Not shared yet" while no choice has been made. It always shows the server's confirmed value, as the switch does: while a choice saves it keeps the old value, after a failed save it keeps the old value, and once the save succeeds it changes with no wait for the counts.
- **AC-4**: With no username yet, there is no card: Account shows today's identity row and the username section first, and makes no summary request. Claiming a username shows the card.
- **AC-5**: While the counts load, the card shows the username and badge at once and a skeleton in each count slot. A brand new account shows real zeros and, when all four tracking counts are 0, the line "Mark what you watch and play to fill this in". Zero is shown as 0, never a dash.
- **AC-6**: When the counts fail to load and no counts are cached, the card keeps the username, email and badge and replaces the counts with "Couldn't load your counts" and a Retry button (44pt). Offline with nothing cached (the query paused with no data) counts as failed, so the skeleton never spins forever. When a refetch fails but counts are cached, the cached counts stay and no error shows. Every other part of Account keeps working. A refused read never shows zeros.
- **AC-7**: Signed out, Account shows its signed out panel as today, with no card and no summary request.
- **AC-8**: After any tracking write settles (movie, episode, season, show, game), the counts are invalidated without delaying the write, so Account reflects the write the next time you see it. Account also refetches the counts when it comes into focus with data older than the app's 60 second `staleTime`, so writes made on another device show up too.
- **AC-9**: The card is not tappable: no chevron, no press feedback, not announced as a button. The header and stats form one accessible element, read as one sentence from core's `profileCardSummary` template: username, badge, then each count as a full number with its singular or plural noun, in display order ("kris, Public, 1 follower, 12 following, 1,234 episodes watched, ..."). While loading it reads the username, badge and "Loading counts"; when failed, the username, badge and "Couldn't load your counts". Retry is its own button beside that element, never inside it. Counts are grouped with commas ("1,234") by a core helper, not the device locale; all six counts of 10,000 or more read compact ("12.3K"). Both the count numbers and their labels stop growing at `PILL_FONT_SCALE_CAP`.
- **AC-10**: `GET /api/v1/me/profile/summary` needs a bearer token (401 without), takes the user only from the token, answers `Cache-Control: private, no-store`, returns the six counts and no time or date, answers 404 `not_found` when the caller has no profile row, and 500 `internal` on a failed read. Its logs carry the event and an outcome class only, never the token or the counts.
- **AC-11**: `my_profile()` is executable by `authenticated` only. It returns at most one row, always the caller's own, whatever the request; zero rows when the caller has no profile row; and joins the security sweep's named exceptions by exact signature. It still works after S4 revokes `get_profile` from `authenticated`.
- **AC-12**: The header and stat strip are shared components in `features/people/` (`profile-header.tsx`, `profile-stat-strip.tsx`), drawn in React Native and hosted in the native Account form through `RNHostView`, so S4's profile page can draw the same pieces.

## Options considered

### Option 1: A self only function wrapping `get_profile`, behind its own route

A new `my_profile()` function looks up the caller's own username and returns `get_profile(that name)`. A new route, `GET /api/v1/me/profile/summary`, maps its counts. The app reads it with its own query, apart from the account read.

**Pros**:
- One counting code path: the card cannot drift from what visitors see.
- No lookup cap, and no dependence on S4's `find_profile`.
- A slow or failed count read cannot block Account's username, visibility or Sign out.

**Cons**:
- One more `security definer` function in the security sweep.
- Two requests when Account opens (the account read and the summary).

### Option 2: Read through `find_profile` with your own username

Reuse S4's lookup route, passing the caller's username.

**Pros**:
- No new SQL and no new route.
- The card reads exactly the payload S4's page reads.

**Cons**:
- Every Account visit and refresh spends the 300 an hour lookup budget, and a capped user's own card would fail.
- S3 could not ship before S4, against the owner's chosen order.

### Option 3: Add the counts to `GET /api/v1/me/profile`

Extend the existing account read with the six counts.

**Pros**:
- One request; no new route.

**Cons**:
- A slow or failed count makes the whole Account tab fail, including Sign out (AGENTS.md section 11 wants failures visible, not total).
- The username save, the visibility switch and the one time sheet all invalidate that query, so each would recount everything.
- Still needs a `security definer` function for the follow counts.

### Option 4: Count in the server from the owner's own tables

The route counts the owner's tracking tables through the bearer client (RLS allows it) and calls `my_followers()` and `my_following()` for the follow counts.

**Pros**:
- No new SQL function.

**Cons**:
- A second copy of section 9's counting rules (season 0, untracked shows) in TypeScript.
- `my_followers()` returns rows, capped at PostgREST's 1000 row limit, so a count above that would be silently wrong unless paged.

## Decision

**Chosen option**: Option 1: a self only function wrapping `get_profile`, behind its own route.

Account gets its counts from `GET /api/v1/me/profile/summary`, which reads `my_profile()`, a thin wrapper that runs `get_profile` for the caller's own username.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.agents/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.agents/skills/supabase-postgres-best-practices/`) · `tanstack-query` (`.agents/skills/tanstack-query/`) · `react-native-testing` (`.agents/skills/react-native-testing/`) · `vitest` (`.agents/skills/vitest/`)

## Rationale

The card's whole promise is "as others see it", so the counts must come from the same code that serves others. Wrapping `get_profile` gives that for free, where Option 4 would copy section 9's rules into a second language and trip over the 1000 row limit on followers. `get_profile` already answers `self` for the owner whether or not they have chosen a visibility (`profile_access`), so the wrapper needs no access logic of its own.

Keeping the read off the lookup cap matters more than saving one function. S4's cap exists to stop username sweeps; your own card is not a lookup and should never be refused because you browsed other profiles. Option 2 would also force S4 first, against the chosen order.

A separate route over Option 3 keeps failure local, which AC-6 requires: a count outage shows an inline Retry while Sign out and the username field still work. It also keeps the cheap account read cheap, since three existing flows invalidate it.

Smaller calls made while writing:

- **The badge reads `GET /me/profile`, not the summary.** That read already carries `visibility` and `visibilityChosen`, and the switch already invalidates it, so the badge updates the moment a choice saves (AC-3). The summary returns counts only, so each value has one source. Runner up: return visibility in the summary too, which would let the badge lag the switch.
- **The summary has its own query key**, `[PRIVATE_QUERY_ROOT, "profile-summary"]`, not under `profileKey`. TanStack Query matches keys by prefix, so a key under `profileKey` would refetch the counts on every username save and visibility change. Runner up: nest it, and accept the extra reads.
- **Freshness through `useTrackingWrite`'s `onSettled`, plus a stale only focus refetch.** Every tracking write in the app goes through that one hook, which already invalidates the library; adding the summary key there covers movies, episodes, seasons, shows and games in one place (AC-8). The summary's invalidation is fired without being awaited, because the native tabs keep Account mounted, so invalidating refetches at once and awaiting it would hold the write's pending state longer. The tab staying mounted also means a write on another device would never show, so Account refetches on focus, but only when the data is past `staleTime`. Runner up: refetch on every Account focus, which costs a request with nothing changed.
- **A new `formatCount` in `packages/core/src/format.ts`**: below 10,000 a hand built English comma grouping ("1,234"), from 10,000 the same rounding as `formatVoteCountCompact` without the "votes" noun ("12.3K"); `formatVoteCountCompact` is rebuilt on the shared rounding so it stays one rule. Hand built, not `toLocaleString`, because the copy is English only and Hermes and Node ICU format differently (CI runs Node 22). A sibling `formatCountFull` gives the comma grouped full number for screen readers. Runner up: always print the full number, which breaks the four cell row at large text sizes.
- **Short visible stat labels.** "Episodes watched" cannot fit a quarter width cell on one line, and the strip's labels are one line by design. The visible labels are Movies, Episodes, Shows and Games; the spoken summary carries the full meaning. Runner up: two line labels, which make the strip taller and uneven at large text.
- **Accessibility grouping.** The header and stats are one accessible element so a screen reader hears the profile once; Retry is a sibling button so it stays reachable. Runner up: one element per cell, which is seven stops for one card.
- **Error versus cached data.** The error panel shows only when the query has no data (errored, or paused offline with nothing cached). A failed refetch over cached counts keeps them, matching how the rest of the app treats a background refetch. Runner up: always show the error, which hides good numbers behind a passing blip.
- **No pull to refresh on Account.** It is a native SwiftUI `Form` (Material cards on Android) with no refresh control today; staleness after writes plus Retry covers the need. Runner up: add one, which would be new native work for one card.
- **The empty line in AC-5** is new copy in core beside `ACCOUNT_COPY`, as are "Not shared yet" and "Couldn't load your counts".

## Feature design

**Data model sketch**:

No table changes. One new function.

**`my_profile()`**: `stable`, `security definer`, owned by `postgres`, `set search_path = ''`, `revoke all ... from public, anon, authenticated`, then `grant execute ... to authenticated`. Returns exactly `get_profile`'s columns (`user_id`, `username`, `access`, `visibility`, `follower_count`, `following_count`, `my_follow`, `their_follow`, `movies_watched`, `episodes_watched`, `shows_tracked`, `games_finished`). Steps:

1. Read `profiles.username` where `user_id = public.require_caller()` (raises `42501` with no `auth.uid()`).
2. No row: return no rows.
3. Otherwise `return query select * from public.get_profile(v_username)`, which answers `access = self` and all six counts.

It takes no argument, so no request can point it at anyone else. As the owner of both functions, `postgres` keeps the right to call `get_profile` after S4's revoke.

**API surface**:

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/me/profile/summary` | GET | none (the user is the token's) | `V1ProfileSummary`: `followerCount`, `followingCount`, `moviesWatched`, `episodesWatched`, `showsTracked`, `gamesFinished` (all non negative integers) | bearer | 401 `unauthenticated`, 404 `not_found` (no profile row), 500 `internal` |

Wrapped in `withV1` (`name: "me.profile.summary"`, `auth: "bearer"`), `private, no-store`. The RPC row is parsed with Zod, since the type generator marks function columns never null; a row with `access` other than `self` or any null count is a 500, never a guessed zero. Additive, so no `MIN_APP_VERSION` change.

**Core contract** (`packages/core/src/api/v1/people.ts`, new): `v1ProfileCountsSchema` (the six counts, `z.number().int().nonnegative()` each) and `v1ProfileSummarySchema` = that schema. S4 builds its `self` and `full` variants from `v1ProfileCountsSchema`, so the field names are shared.

**Mobile design**:

- `features/account/account.ts`: `profileSummaryKey = [PRIVATE_QUERY_ROOT, "profile-summary"]` and `useProfileSummary(enabled)`, enabled only with a session and a username. Under `PRIVATE_QUERY_ROOT`, so sign out clears it. The app's default retry and 60 second `staleTime` apply.
- `features/tracking/tracking.ts`: `useTrackingWrite`'s `onSettled` invalidates `profileSummaryKey` with the library keys.
- `features/people/profile-header.tsx`: username, optional secondary line (the email here; S4 passes none), badge, follower and following counts. Props only, no data fetching, so S4 can feed it from `V1Profile`.
- `features/people/profile-stat-strip.tsx`: the four cells in one row, built on the title page's strip pieces (the cell layout and `CellLabel`'s font cap from `features/titles/stat-strip.tsx`, moved to a shared place if they must be imported across features). It takes counts, a loading flag (skeleton cells), an error slot (message and Retry) and a `surface` flag: inside Account's Form section it draws no `GroupedSurface` of its own, since the section is already the plate (the plate rule, `packages/core/AGENTS.md`); S4's page passes `surface` to get one.
- Hosting: the header and strip sit in one `RNHostView` with `matchContents` vertical and the section's full width, so the cells keep their width and the height follows the loading, error and empty states. The first build task proves this on iOS and Android before anything else; if a platform cannot size it, that platform draws the card with native rows (texts in a `VStack` and an `HStack` of four) from the same props, and the S4 reuse note in Follow-up changes to match.
- `features/people/AGENTS.md`: new, stating that the folder holds the profile pieces Account and S4 share, that they fetch nothing, and that no time or date may be passed to them.
- `features/account/native/account-form.tsx` and `.android.tsx`: the signed in model gains a `card` field; when present, the first `Section` (`Who`) hosts the header and stat strip in place of the name and email texts, and the Sign out button stays as the next row of that section. With no username, the model has no `card` and the section is unchanged (AC-4).
- Account screen: `useFocusEffect` refetches the summary when its data is stale (AC-8). The card's state is `loading` while the query is pending and fetching, `error` when it has no data and is errored or paused, otherwise `ready` with the data (cached data wins over a failed refetch, AC-6).
- Copy in core beside `ACCOUNT_COPY`: "Not shared yet", "Couldn't load your counts", "Loading counts", "Mark what you watch and play to fill this in", the short labels (Movies, Episodes, Shows, Games, Followers, Following), the singular and plural spoken nouns, and `profileCardSummary(state)`, the one template that builds the spoken sentence for the loading, error and ready states.
- Layout: the screen has no precedent, so its layout is approved in the `/develop` plan (AGENTS.md section 3).

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| every request | the user | the verified bearer token (`withV1`), never a param |
| card | username | `GET /me/profile` `username` (already loaded by Account) |
| card | email line | `session.user.email`, as today's identity row |
| card | badge | `GET /me/profile` `visibility` and `visibilityChosen`: chosen public, chosen private, or not chosen |
| card shown or not | whether a username exists | `GET /me/profile` `username` is not null |
| summary route | the six counts | `my_profile()` row, which is `get_profile`'s `self` row (spec 0042 counting rules) |
| summary route | 404 | zero rows from `my_profile()` (no `profiles` row) |
| card | count text (all six) | core `formatCount`: comma grouped below 10,000, compact from 10,000 |
| card | screen reader text | core `profileCardSummary`, built from the username, badge text, `formatCountFull` and the singular or plural noun per count |
| card | visible stat labels | core short labels: Movies, Episodes, Shows, Games, Followers, Following |
| card | empty line | all four tracking counts are 0 |
| card | staleness | `useTrackingWrite`'s `onSettled` invalidating `profileSummaryKey` (not awaited), and Account's focus refetch when the data is past `staleTime` |
| card | error and Retry | the summary query with no data and errored or paused; Retry calls its `refetch` |
| card | badge during a save | `GET /me/profile`, which only changes after the server confirms the write |

**Key invariants**:
- `my_profile()` can only ever return the caller's own row.
- The card's counts and S4's full view counts come from one function, `get_profile`.
- The summary response carries no time or date.
- A failed or missing count never displays as 0.
- The account read and the summary read fail independently.

**Security model**:
- Owner only: the route reads the caller from the token and the function takes no argument. Nothing about another person is read or shown.
- `my_profile()` is a named exception in the security sweep (pgTAP 140), alongside spec 0042's functions; `anon` cannot execute it.
- The response is private and never stored in a shared cache.
- No legal change: no new processor, no new data shown to anyone else, nothing new kept. `/privacy`, `/terms`, `docs/store-privacy-labels.md` and `LEGAL_LAST_UPDATED` stay as they are.

**Configuration required**: none. No new environment variable, service or dependency.

**Critical test scenarios**:
- Happy path: a user with a username, two watched movies, one finished game and one approved follower opens Account and sees those numbers, verifies **AC-1**, **AC-2**.
- Parity: for a seeded user with specials, unaired and untracked show episodes, `my_profile()` equals `get_profile(own name)` column for column, verifies **AC-2**, **AC-11**.
- Badge: not chosen reads "Not shared yet"; switching to Public changes the badge without the counts reloading, verifies **AC-3**.
- No username: no card and no request to the summary route, verifies **AC-4**.
- Failure: the summary answers 500; the card shows the error and Retry while Sign out and the username field still work, and no zero appears, verifies **AC-6**.
- Offline: with no cached counts and the network off, the card shows the error, not an endless skeleton; with cached counts, a failed refetch keeps them, verifies **AC-6**.
- Freshness: marking a movie watched, then returning to Account, shows movies watched up by one, and the write's success haptic is not delayed by the summary fetch; a write on another device shows after Account regains focus past `staleTime`, verifies **AC-8**.
- Formatting: 1, 999, 1,234 and 12,345 render as "1", "999", "1,234" and "12.3K", and the spoken summary says "1 follower" and "1,234 episodes watched", verifies **AC-9**.
- Auth: no token is 401; a user with no profile row gets 404; `anon` executing `my_profile()` is refused, verifies **AC-10**, **AC-11**.
- After S4's revoke: with `get_profile` not executable by `authenticated`, `my_profile()` still returns the caller's row, verifies **AC-11**.
- Accessibility: a screen reader reads the card once, as text, with full numbers; Retry is a 44pt button, verifies **AC-6**, **AC-9**.

## Build plan

Ordered for the Tracer Bullet approach: the thinnest thread (one function, one route, the counts on screen) runs end to end first through Postgres, the server and the app, then the card fills in its states. The schema ships as **one migration**.

1. Add `my_profile()` in `supabase/schemas/05-functions.sql` and one migration, with its owner, revoke and grant. Write pgTAP suite `260-my-profile` (own row only, zero rows without a profile, parity with `get_profile` over specials, unaired and untracked episodes, `anon` refused, still works with `get_profile` revoked inside the test) and add the function to 010, 020 and 140's named exceptions. Regenerate types with `pnpm db:types`. Satisfies **AC-2**, **AC-11**.
2. Add `people.ts` in core (`v1ProfileCountsSchema`, `v1ProfileSummarySchema`), `formatCount` and `formatCountFull` (with `formatVoteCountCompact` rebuilt on the shared rounding) and the new copy. Add `GET /api/v1/me/profile/summary` with Zod parsing of the row, outcome only logs and route tests for 200, 401, 404, 500 and `private, no-store`. Satisfies **AC-2**, **AC-10**.
3. Spike first: put a placeholder header and four cell row in `RNHostView` inside the `Who` section on the iOS simulator and an Android emulator, and confirm width and height follow the content. If a platform fails, switch it to the native rows fallback (*Mobile design*, Hosting) before going on. Then add `profileSummaryKey` and `useProfileSummary`, `features/people/profile-header.tsx` and `profile-stat-strip.tsx`, and the card above Sign out in both native Account forms; run it end to end on the simulator with real counts. Satisfies **AC-1**, **AC-3**, **AC-4**, **AC-7**, **AC-12**.
4. Fill in the states and reach: skeleton cells, the empty line, the inline error and Retry (including paused offline and cached data over a failed refetch), `profileCardSummary` and the accessible grouping, `formatCount` and `formatCountFull`, the font scale cap on numbers and labels, the unawaited `onSettled` invalidation in `useTrackingWrite` and the stale only focus refetch, with component tests for each state and unit tests for the formatters. Satisfies **AC-5**, **AC-6**, **AC-8**, **AC-9**.
5. Write `features/people/AGENTS.md`; add the function to `supabase/AGENTS.md`, the route to `app/AGENTS.md`, and the card to `features/account/AGENTS.md`. Run section 13's checks, and push the migration to production before merging, once the owner approves (`docs/deploy.md`). Satisfies **AC-11**, **AC-12**.

## Consequences

**Positive**:
- A user sees exactly what their visibility choice exposes, in the numbers visitors will see.
- S4 starts with its header, stat strip and counts contract already built and tested.
- The card never touches the lookup cap.

**Negative / tradeoffs**:
- One more `security definer` function to keep in the security sweep.
- Account makes two requests on open instead of one.
- The card is display only until S4 lands, so there is no way yet to preview the full page others see.
- Follow counts read 0 for everyone until S5 brings following.
- Every tracking write now also refetches the summary, at once while Account is mounted (the native tabs keep it mounted), a small extra read per write.
- The RNHostView card is unproven inside a native Form; if the spike fails on a platform, that platform draws native rows and S4 reuses less.

**Neutral**:
- `get_profile` keeps its current grant until S4 revokes it; `my_profile()` does not care either way.
- No `MIN_APP_VERSION` change: the route is new.
- Spec 0044 changes to reuse these components and to add the tap that opens your own profile page.

## Follow-up

- [x] S4 (spec 0044): reuse `profile-header.tsx`, `profile-stat-strip.tsx` and `v1ProfileCountsSchema`, make the Account card open `users/[your username]` once that route exists, and number its pgTAP suite `270-profile-lookup`, since this spec takes `260`.
- [ ] S5: invalidate `profileSummaryKey` after every follow write, so follower and following counts refresh.
