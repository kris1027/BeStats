# Rationale: your own profile card

## Context

S1 (spec 0042) gave every account a profile others may see, and S2 (spec 0043) let each user choose Public or Private. Nothing in the app yet shows a user what that choice exposes. The Account tab opens with a plain identity row (the username, or the email while no username exists, with the email under it), then the username field and the Profile visibility switch.

The counts a visitor would see are worked out by `get_profile` (spec 0042): approved followers and following, movies with a watch mark, watched regular episodes (season 0 excluded, untracked shows included), tracked shows and finished games. Those rules already match AGENTS.md section 9; a second copy of them would be a second place to keep in step.

Two forces shape the read path. First, spec 0044 (S4) revokes `get_profile` from the `authenticated` role and makes `find_profile` the only client path to a profile, with a cap of 300 lookups an hour logged in Postgres. A card that read itself through `find_profile` would spend that budget every time Account opened. Second, the follow tables have no client grant at all (AGENTS.md section 11), so the owner cannot count their own followers from the app's bearer client; any follow count has to come from a `security definer` function.

S4 is in progress but not built; its spec plans a `profile-header.tsx` and a stat strip. The owner chose to build S3 first, so S3 creates those shared pieces and S4 reuses them. Platform: the Expo app (`apps/mobile`) with one new `/api/v1` route on the server (`apps/server`), one contract in `packages/core`, and one function in `supabase/`. Compliance scope is GDPR, but nothing here shows one person's data to another: the card is the owner's own data, shown only to them.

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
