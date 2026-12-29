# 0046. Following and follow requests

**Date**: 2026-12-24
**Status**: Accepted

Scope feature: [S5. Following and follow requests](../../scope/social.md) · GA tier

## Summary

People can now follow each other in the app. A profile gets a Follow button, and Account gets three lists: Follow requests, Followers and Following. A number on the Account tab tells you when a request is waiting. The database rules already exist (spec 0042), so this feature adds only server routes and screens, with no migration (database change). The app always shows what the database confirmed, and it never tells a sender that their request was declined.

## Requirements

**User stories**:
- As a signed in user, I want to follow someone from their profile, so that I can see what they watch, play and rate.
- As a private user, I want to see and answer the requests waiting for me, so that only people I accept see my library.
- As a user, I want to see who follows me and whom I follow, and to end either one, so that I stay in control.

**Acceptance criteria**. "Lists" means Follow requests, Followers, and Following with its two segments, Following and Requested.

Follow button:
- **AC-1**: On another person's profile a button reads Follow, Requested or Following, from `myFollow`. It shows on the full and the limited view. It never shows on your own profile, on a profile you blocked, or on the not found state.
- **AC-2**: Following a public profile makes the button read Following. Following a private one makes it read Requested. The database's answer alone picks which. Until it answers, the button shows it is busy and ignores taps, and the old value stays.
- **AC-3**: Tapping Requested cancels the request in one tap. Tapping Following on a public profile unfollows in one tap. On a private profile it asks first (*Copy*).
- **AC-4**: After a confirmed write, every cached copy of that person's profile updates by the *Cached profile* table, with no lookup spent. A new lookup runs only in the cases that section names.
- **AC-5**: A user with a username but no visibility choice who taps Follow gets the existing visibility sheet. Once their choice is saved and the sheet closes, the follow they asked for is sent by itself, once. If they already chose on another device, it is sent with no sheet. Closing the sheet without a choice follows nobody and saves no dismissal. A user with no username reads "Choose a username in Account first."
- **AC-6**: The 101st new follow in 24 hours writes nothing, leaves the button as it was, and shows the limit line (*Copy*) in a toast, with no time.

The other person's side:
- **AC-7**: A profile whose owner follows you shows "Follows you", and the header's spoken sentence includes it. A profile whose owner's request waits for you shows a panel with Approve and Decline. The answer updates the page by the *Cached profile* table.

Lists:
- **AC-8**: Once you have a username, Account shows three rows under the profile card: Follow requests (with the waiting count when it is above zero), Followers, and Following. Each opens its own screen in the Account tab.
- **AC-9**: Each list shows usernames, newest first, 50 per page with infinite scroll. Tapping a name opens that person's profile, which agrees with the list it was opened from (*Cached profile*). Every row has visible buttons: Approve and Decline (requests), Remove (followers), Unfollow (following), Cancel (requested).
- **AC-10**: Decline, Remove, and Unfollow in the list always ask first. Approve and Cancel do not. The row leaves only after the server confirms, and the count drops with it, then the list reloads. While a write runs, only that row's buttons are disabled.
- **AC-11**: Approving a request that is no longer waiting shows "This request is no longer waiting." and the list reloads. Declining a request already approved elsewhere shows the same line and reloads, and the follower stays.
- **AC-12**: Requested lists waiting and declined requests with nothing that tells them apart. No screen, answer, message or count ever tells a sender about a decline.
- **AC-13**: Every list has loading, empty, error with Retry, next page error with Retry, offline and signed out states, and pull to refresh. Offline with nothing loaded is an error, never an endless skeleton.

Counts and badge:
- **AC-14**: The Account tab shows a badge with the number of waiting requests, "99+" above 99, and none at zero, signed out, or before the first answer. The badge, the Account row and the list read one cached answer, so they never disagree.
- **AC-15**: That answer is read at launch, when the app returns to the front, and when Account opens, each time only if it is older than 60 seconds, and after every finished write that touches it.
- **AC-16**: Each finished follow write refreshes the Account card's counts. Switching to Public also reloads the requests, the followers and those counts, since it approves every waiting request.

Failure:
- **AC-17**: A refused or failed write leaves the screen on the last confirmed state and shows a toast with the server's words. The one exception is a follow answered 404 or `blocked_by_you`: no toast, because the page itself changes. A write that never reached the server offers Retry in the toast. No write is retried by itself or saved for later. A session that ended follows the app's existing sign out path.

Security and quality:
- **AC-18**: Every route needs a bearer token (401 without one), takes the caller from the token only, answers `private, no-store`, and returns no time, no date and no `declined` status. A badly formed user ID or page is 400. Logs carry the route's event and an outcome class, never a username, a user ID or a token.
- **AC-19**: Route tests and a run against the local database prove that one user cannot read another's lists or answer another's requests, and that a stranger, a waiting sender, a declined sender and an approved follower each get only what spec 0042 allows.
- **AC-20**: Everything works on iOS and Android with VoiceOver and TalkBack, 44pt touch targets and the largest text size. Each row button's spoken name includes the username.

## Decision

**Chosen option**: Option 1: one resource per list, with the app updating its own cache from the confirmed answer.

Each owner list is a `/api/v1/me` resource with idempotent `PUT` and `DELETE` (safe to repeat), a thin layer over spec 0042's functions. The app waits for the answer, then updates its cached profile itself and spends a profile lookup only when access may have changed.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.agents/skills/supabase/`) · `expo-router` (`.agents/skills/expo-router/`) · `tanstack-query` (`.agents/skills/tanstack-query/`) · `react-native-testing` (`.agents/skills/react-native-testing/`) · `vitest` (`.agents/skills/vitest/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

### Data model sketch

No new table, column, function, grant or error code. S5 uses spec 0042 as it stands:

| Entity | Key | Used here | Cardinality |
|---|---|---|---|
| `profiles` | `user_id` | `username`, `visibility`, `visibility_chosen_at` | one per account |
| `user_follows` | (`user_id`, `followed_id`) | `status`: `pending`, `approved`, `declined` | accounts N:M accounts |
| `user_follow_log` | `id` | the cap of 100 new follows in 24 hours | account 1:N |

The state machine is spec 0042's (*State transitions*). A sender sees only `none`, `requested` and `following`.

### API surface

All under `/api/v1/me`, wrapped in `withV1` with `auth: "bearer"`, and `private, no-store`. Folders use `[userId]`.

| Endpoint | Method | Calls | Success | Key errors |
|---|---|---|---|---|
| `/following` | GET | `my_following` | `V1PeoplePage` | 400, 401, 500 |
| `/followers` | GET | `my_followers` | `V1PeoplePage` | same |
| `/follow-requests` | GET | `my_follow_requests` | `V1PeoplePage` | same |
| `/sent-requests` | GET | `my_sent_requests` | `V1PeoplePage` | same |
| `/following/{userId}` | PUT | `follow_user` | `{ ok: true, follow }`, `follow` is `following` or `requested` | 404 `not_found`, 409 `conflict` (reason `profile_not_ready` or `blocked_by_you`), 429 `rate_limited` (reason `follow_limit_reached`, with the limit line as `message`, never the shared "in a minute" text) |
| `/following/{userId}` | DELETE | `unfollow_user` | `{ ok: true }` | none beyond the shared ones |
| `/follow-requests/{userId}` | PUT | `approve_follow` | `{ ok: true }` | 404 `not_found` (reason `request_gone`) |
| `/follow-requests/{userId}` | DELETE | `decline_follow` | `{ ok: true }` | 404 `not_found` (reason `request_gone`) |
| `/followers/{userId}` | DELETE | `remove_follower` | `{ ok: true }` | none beyond the shared ones |

- Every list takes `page` (whole number, 1 or more, default 1). `V1PeoplePage` is `{ page, pageSize: 50, people: [{ userId, username }], total, nextPage }`. `nextPage` is null on the last page.
- Every `userId` is parsed with `z.guid()`. Every action answers 400, 401 and 500 like the lists.
- Contracts join `packages/core/src/api/v1/people.ts`. Error words and app copy go in a new `packages/core/src/people/follow.ts`.
- Lists read through `readCounted` (`lib/tracking/library-lists.ts`), which gains an optional `pageSize` (default unchanged): order by `list_position`, `.range()`, exact count. A page past the end is empty with the real total. Rows are parsed with Zod, because the type generator marks function columns never null.
- Commands live in `apps/server/lib/auth/commands/follows.ts`, take `bearerDeps`, and neither throw nor log. One classifier in `lib/auth/supabase-error.ts` maps SQLSTATE only: `BS005`, `BS006`, `BS007`, `BS008`, else `unexpected`. The command turns `BS005` into `request_gone` for approve and decline.

### Cached profile

After a confirmed write the app finds every cached profile with that `userId` (whatever username it is keyed by), cancels any read of it still running, and applies this. Counts move only when the cached state really changes.

| Write | Answer | Cached change | Look up again when |
|---|---|---|---|
| follow | `following` | `myFollow` = `following`, `followerCount` +1 | cached `access` is `limited` |
| follow | `requested` | `myFollow` = `requested` | cached `access` is `full` |
| follow | 404, or 409 `blocked_by_you` | none | always; the page shows what comes back, with no toast |
| unfollow or cancel | ok | `myFollow` = `none`, `followerCount` −1 if it was `following` | cached profile is private with `access` `full` |
| approve | ok | `theirFollow` = `following`, `followingCount` +1 | never |
| approve | 404 | `theirFollow` = `none` | never |
| decline | ok | `theirFollow` = `none` | never |
| decline | 404 | `theirFollow` = `following`, `followingCount` +1 | never |
| remove | ok | `theirFollow` = `none`, `followingCount` −1 | never |
| going public | ok | `theirFollow` `requested` becomes `following`, `followingCount` +1 | never |

"Look up again" drops that person's cached library pages and resets their profile query, so an open page looks up at once and a closed one waits until it opens. If that lookup meets the hourly cap, the page shows its existing cap message with Retry, and the write still stands. A query that is on screen counts as open, also the People row in Search.

**A profile read still running with no answer yet** is reset after a follow write, since its answer may predate the write.

**Opened from a list**: the profile page keeps a cached answer however old it is (spec 0044), so tapping a row first compares that answer with the list. If they disagree, the app resets the profile before it opens, which costs one lookup.

| List | The cached profile must say |
|---|---|
| Follow requests | `theirFollow` is `requested` |
| Followers | `theirFollow` is `following` |
| Following | `myFollow` is `following` |
| Requested | `myFollow` is `requested` |

After every finished follow write the app invalidates (marks old, so it reloads) `profileSummaryKey` and the lists it touches, failed writes included, since a write that timed out may still have been saved. Only a 401 does not, because the session is gone. Follow, unfollow and cancel touch Following and Requested; approve, decline and remove touch Follow requests and Followers.

### Mobile design

- **Files** in `apps/mobile/src/features/people/`: `follows.ts` (list queries, the write hook, the badge count), `follow-button.tsx`, `follow-request-panel.tsx`, `follow-actions.ts` (Approve and Decline, shared by the panel and the list), `people-list.tsx` (the shared list and row), `follow-lists.tsx` (the three screens). `followKeys` sit beside `peopleKeys` under the same root, so sign out wipes them and they are never saved to disk.
- **Routes** beside `account/about`: `account/follow-requests.tsx`, `account/followers.tsx`, `account/following.tsx`, each with its title from *Copy*. None is a deep link target.
- **Profile page**: the button and the request panel sit outside `ProfileTop`'s single accessible element, or a screen reader could not reach them. They show on the full view (above the library) and the limited view. The limited view keeps "This profile is private", and "Request sent" while requested. This replaces "no follow button" in spec 0044, AC-9.
- **Following screen**: the app's segmented control switches Following and Requested. It opens on Following.
- **Rows**: a confirmed write removes the row and lowers `total` in the same cache update, so the badge stays right even if the reload fails. Approving or declining on a profile lowers the waiting `total` too when the person is on a page of the requests not loaded yet. Pages are joined with repeated `userId`s dropped, since new follows can shift them.
- **Account**: `GroupedRow` gains an optional `value`, drawn before the chevron on both platforms and spoken in the label.
- **Badge**: `NativeTabs.Trigger.Badge` in `(tabs)/_layout.tsx`, with `hidden` when there is nothing to show. The tabs themselves stay static. The count is `total` of the first page of the Follow requests query.
- **Return to the front**: React Native reports no window focus, and nothing in the app refetches queries on return today, so one `AppState` listener refetches this query alone when it is stale. It does not turn on focus refetching for the whole app, which would spend profile lookups.
- **Questions**: the platform's own dialog (`Alert.alert`), with Cancel and one destructive button.
- **Visibility sheet**: Follow is always sent. On 409 `profile_not_ready` the app first marks the sheet held for this user, so the gate cannot open a second one, then reloads `/me/profile`. A failed reload shows the fallback line. With no username it shows the username line. With a choice already made it sends the follow again. Otherwise it remembers the follow, with the signed in user's ID and the person's ID, and opens `/visibility-choice`. Signing out drops it. When the profile page has focus again it sends the follow if `visibilityChosen` is now true, else forgets it. A second `profile_not_ready` is shown as a plain failure, so it cannot loop. `VisibilitySheetGate` must save a dismissal only for a sheet it opened itself.
- **Feedback**: a confirmed write gives the existing confirm haptic, a refused one the refused haptic, as tracking writes do. The button's new state is announced, and so is each confirmed row or panel action, since its control goes away. A new write about a person closes their earlier failure toast, so an old Retry never undoes a later choice.
- **Layout**: from existing pieces. These screens have no precedent, so the `/develop` plan gets their layout approved (AGENTS.md section 3).

### Copy

In core's `people/follow.ts`. `{name}` is the username.

| Where | Words |
|---|---|
| Screen titles and Account rows | Follow requests · Followers · Following |
| Account row, spoken | Follow requests, 3 waiting (no count: just the label) |
| Following screen segments | Following · Requested |
| Button | Follow · Requested · Following |
| Button, spoken | Follow {name} · Requested, {name} · Following {name} |
| Button while busy, spoken | Saving, {name} |
| Row buttons | Approve · Decline · Remove · Unfollow · Cancel |
| Row buttons, spoken | Approve {name}'s request · Decline {name}'s request · Remove {name} · Unfollow {name} · Cancel your request to {name} |
| Row and panel actions once confirmed, spoken | Approved {name}'s request · Declined {name}'s request · Removed {name} · Unfollowed {name} · Canceled your request to {name} |
| Dialog buttons | Cancel, then Unfollow, Decline or Remove |
| Button hints | Cancels your request · Unfollows |
| Label | Follows you |
| Panel | {name} asked to follow you · Approve · Decline |
| Unfollow on a private profile | Unfollow {name}? · You'll lose access to their library and must ask again. |
| Unfollow in the list | Unfollow {name}? · If their profile is private, you'll need to ask again. |
| Decline | Decline {name}'s request? · You can't undo this. They won't be told. |
| Remove | Remove {name} as a follower? · They won't be told. If your profile is public, they can still see it and follow you again. |
| Limit | You've reached the limit of 100 new follows in 24 hours. Try again later. |
| Gone | This request is no longer waiting. |
| No username | Choose a username in Account first. |
| Failure fallback | Something went wrong. Try again. |
| List loading, spoken | Loading people |
| List failed or offline | Couldn't load this list · This list didn't load. Try again in a moment. · Retry |
| Next page failed, or a reload failed with people shown (they stay) | This list didn't load. Try again in a moment. · Retry |
| Signed out | Sign in to see your people · Your followers and requests show only to you. · Sign in |
| Empty lists | No follow requests · No followers yet · You don't follow anyone yet · No requests waiting for an answer |

### Value sourcing

| Action | Value produced / displayed | Source |
|---|---|---|
| every route | the caller | the verified bearer token, then `auth.uid()` in the function |
| every action | the other person | `userId` from the loaded profile or list row, sent in the path |
| profile | button state | `myFollow` of the cached profile, from `find_profile` or the last confirmed write |
| profile | "Follows you", request panel | `theirFollow` of the same row: `following` or `requested` |
| profile | whether Unfollow asks first | `visibility` of the cached profile |
| follow | `following` or `requested` | the return value of `follow_user` |
| profile | counts after a write | the *Cached profile* table over the cached counts |
| lists | username and ID | `username`, `user_id` of the four `my_*` functions |
| lists | order | `list_position` (newest first, spec 0042) |
| lists | `total`, `nextPage` | the exact count of the same call; `nextPage` when `page * 50 < total` |
| badge and Account row | waiting count | `total` of `/me/follow-requests`, page 1 |
| badge | "99+" | derived from that count; the platform speaks the badge itself |
| limit line | 100 and 24 hours | spec 0042, AC-12; fixed words, since the database returns no time |
| no choice yet | which way to go | `username` and `visibilityChosen` of `/me/profile`, reloaded after the 409 |
| going public | when to reload | the success of `PUT /me/profile/visibility` |
| Account card | follower and following counts | `/me/profile/summary`, refetched after each write |

### Key invariants

- The database decides every follow state. The app never works out Following or Requested from `visibility`.
- Nothing on screen changes before the server confirms it.
- The sender's side never carries a decline: not in a body, a `reason`, a count or a log.
- The count and the list come from one cached query.
- A lookup is spent only when access may have changed, a cached profile disagrees with the list it was opened from, or a read was still running during a write.

### Security model

- The follower owns their follows. The followed person owns approve, decline and remove. The functions enforce both by taking the caller from the token, so another person's ID in the path only ever names the other side of the caller's own relation.
- Lists are visible to their owner only. No route takes an owner ID.
- A block, an owner who has not chosen and a missing account all answer the same 404 to a follow.
- Compliance scope: GDPR. The follow graph is personal data. `/privacy`, `/terms` and the store answers already describe follows, requests, silent declines and the daily limit (spec 0043), so they and `LEGAL_LAST_UPDATED` stay as they are. No audit log is added: follow history would be new personal data nobody needs.
- Accepted limit, from spec 0042: a declined sender can guess it when Requested turns into Follow after the owner goes public.
- Accepted limit: a page that still says Requested may be old. If the owner approved in the meantime, tapping it ends the approved follow without asking. You asked for no follow and you get none, but a private owner must approve you again.

### Critical test scenarios

- Happy path: A follows private B, B sees the badge and approves, A pulls to refresh and sees B's library, verifies **AC-2**, **AC-10**, **AC-14**.
- Public follow: the button reads Following, the count goes up by one, and no lookup is sent, verifies **AC-2**, **AC-4**.
- Silent decline: B declines A. A still reads Requested on the profile and in the list, with the same answer shape as a waiting request, verifies **AC-12**, **AC-18**.
- Stale visibility: the cached page says public and the owner went private. Follow answers `requested`, and the page looks up again and shows the limited view, verifies **AC-4**.
- Private unfollow, from the page and from the list: the library is gone from the cache and the page shows the limited view, verifies **AC-3**, **AC-4**, **AC-10**.
- No choice yet: Follow opens the sheet. Choosing sends one follow. Closing sends none and saves no dismissal, also when the gate opened its own sheet over the same page earlier, verifies **AC-5**.
- Old copy: B viewed A before A asked. Tapping A in Follow requests looks A up again and shows the panel, verifies **AC-7**, **AC-9**.
- Timed out write: the server saves an approval but the answer never arrives. The toast offers Retry, and the list, badge and counts still reload, verifies **AC-15**, **AC-16**, **AC-17**.
- Request gone: A cancels while B looks at it. Approve shows the line and the row leaves, verifies **AC-11**.
- Limit: with 100 log rows the follow answers 429, the button still reads Follow, and the limit line shows, verifies **AC-6**.
- Offline: a write fails with Retry in the toast, and a list never loaded shows the error, verifies **AC-13**, **AC-17**.
- Access: C cannot approve a request sent to B, and no token gets 401, verifies **AC-18**, **AC-19**.

## Build plan

Ordered for the Tracer Bullet approach: following one public person works end to end first, then requests, then the lists and the badge. No migration ships with it.

1. Add the follow action contracts, error words and copy in core, the classifier, `follow_user` and `unfollow_user` commands, and `PUT` and `DELETE /me/following/{userId}` with route tests. Satisfies **AC-2**, **AC-6**, **AC-18**.
2. Add the write hook with the *Cached profile* updates, and the button on the full and limited views, with the private Unfollow question and failure toasts. Run it on the simulator. Satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-6**, **AC-16**, **AC-17**.
3. Add the visibility sheet path, and make the gate save a dismissal only for its own sheet. Satisfies **AC-5**.
4. Add `V1PeoplePage`, the `pageSize` option on `readCounted`, and the four list routes with tests. Satisfies **AC-9**, **AC-12**, **AC-18**.
5. Add the approve, decline and remove routes with tests. Satisfies **AC-10**, **AC-11**, **AC-18**.
6. Add the shared list, the three screens and their routes, and the Account rows. Satisfies **AC-8**, **AC-9**, **AC-10**, **AC-11**, **AC-12**, **AC-13**.
7. Add "Follows you" and the request panel to the profile. Satisfies **AC-7**, **AC-11**.
8. Add the tab badge on iOS and Android, the return to front refresh, and the reload after going public. Check early that the badge changes and hides without remounting the tabs. Satisfies **AC-14**, **AC-15**, **AC-16**.
9. Extend the local database suite (`pnpm api:local`) with the access matrix, using accounts it creates and deletes, since a client cannot clear `user_follow_log`. Update the route lists that `routes.test.ts` and `with-v1.test.ts` hold. Satisfies **AC-19**.
10. Check both platforms with a screen reader and the largest text. Update root `AGENTS.md` section 1, `apps/server/app/AGENTS.md`, `apps/server/lib/auth/AGENTS.md` and the `people` and `account` feature files, and run section 13's checks. Satisfies **AC-18**, **AC-20**.

## Consequences

**Positive**:
- Private profiles become useful: people can ask, and owners can answer.
- Every rule stays in Postgres, already tested. The routes are thin.
- Nothing has to reach the production database before the merge.

**Negative / tradeoffs**:
- The app keeps its own small update table for cached profiles. A new follow state would have to be added there too.
- A count updated in place can be off by what others did since the last lookup, until the next refresh.
- Every signed in launch makes one more server call.
- An approval reaches the sender only when they refresh or open the page again.
- A declined person can cancel and ask again, up to the daily cap. Blocking (S6) is the answer to that.
- List rows cannot say who is private or whom you follow back.

**Neutral**:
- Spec 0044's limited view gains the button it left out.
- No new dependency, environment variable, processor or `MIN_APP_VERSION` change.

## Follow-up

- [ ] S6: add Block to the profile and the follower rows, which already have a visible Remove button. Decide how both fit.
- [ ] If people ask for Follow back in the list, extend `my_followers` with the caller's own follow state, which needs a migration.
- [ ] When push notifications arrive, send one for a new request, and drop the launch read if it is no longer needed.
