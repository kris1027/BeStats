# 0047. Blocking

**Date**: 2026-12-25
**Status**: In Progress

Scope feature: [S6. Blocking](../../scope/social.md) · GA tier

## Summary

You can now block someone from their profile, or from a row in Followers or Follow requests, and unblock them from a new Blocked list in Account. The same menu has Report, which opens a ready made email about the username. The database rules for blocking already exist and are tested (spec 0042), so this feature adds only server routes and screens, with no migration (database change).

## Requirements

**User stories**:
- As a signed in user, I want to block someone wherever they reach me, so that they can't find or follow me.
- As a user, I want to see whom I blocked and unblock them, so that a block is never a dead end.
- As a user, I want to report an offensive username from the app, so that I don't have to search for an address.

**Acceptance criteria**. "The person menu" means the "..." menu of AC-1 and AC-2.

Block:
- **AC-1**: Another person's profile has a "..." menu in the header, on the full and the limited view, with Report and Block. On someone you blocked it holds Report alone. It never shows on your own profile, nor on the loading, error, not found or signed out states.
- **AC-2**: Every row in Followers and Follow requests has a "..." button after its existing buttons, with the same Report and Block. The Following and Requested rows do not change.
- **AC-3**: Block always asks first, in the platform's dialog (*Copy*). Cancel sends nothing.
- **AC-4**: A confirmed block on the profile page changes it in place to the blocked view: the username, "You blocked this person" and an Unblock button. Their library leaves the app's memory. No profile lookup is spent, also when the library was still loading a page.
- **AC-5**: A confirmed block takes the person off every follow list the app has loaded, and the badge, the Account row and the follower counts follow. The Follow requests total drops only when their request was in the loaded list. Otherwise the reload corrects it.
- **AC-6**: Blocking works before the caller has a username or a visibility choice, and never opens the visibility sheet.
- **AC-7**: Blocking someone who can't be found any more (they blocked you first, or deleted their account) answers one 404. The profile page looks them up again and shows what comes back, with no toast. A list shows "We couldn't find that person." and reloads.

Unblock:
- **AC-8**: The blocked view and each Blocked row have a visible Unblock button. It always asks first (*Copy*).
- **AC-9**: A confirmed unblock on the profile page looks the person up again and shows the view that comes back. In the list the row leaves. No follow or request comes back in either direction.

Blocked list and search:
- **AC-10**: Account shows a Blocked row after Following, with no number. It shows even without a username, while the other three stay hidden until there is one.
- **AC-11**: The Blocked list shows usernames, newest block first, 50 per page, with the states of the other lists: loading, empty, error with Retry, next page error with Retry, offline, signed out, and pull to refresh. Tapping a name opens the profile, which agrees with the list (*Cached profile*).
- **AC-12**: In Search, the row of someone you blocked carries a "Blocked" badge and is spoken "{name}, Blocked".

Report:
- **AC-13**: Report opens the phone's mail app with a new email to `CONTACT_EMAIL`, holding the username, the account ID and a line asking what is wrong. The app sends nothing itself and never claims a report was sent.
- **AC-14**: When no app can open the email, a dialog gives the address, the username to name and the number of days for an answer (*Copy*).

Failure, security and quality:
- **AC-15**: Nothing on screen changes before the server confirms. A failed write keeps the last confirmed state and shows a toast with the server's words. Only a write that never reached the server offers Retry. While any write about a person runs, every follow, block and unblock control for them is off. The "..." button and Report stay on.
- **AC-16**: Each route needs a bearer token (401 without one), takes the caller from the token only, answers `private, no-store`, and returns no time or date. A badly formed user ID or page is 400. Logs never carry a username, a user ID or a token.
- **AC-17**: Tests through the routes, on the local database, prove that a block ends follows and requests both ways, that the blocked person gets exactly the answers a missing account gives, that nobody can read or end another person's blocks, and that unblocking restores nothing.
- **AC-18**: `/terms` says the app's Report opens that email, and `/privacy` says what an email to the operator holds and how long it is kept (*Legal text*). `LEGAL_LAST_UPDATED` becomes the merge day, and `docs/store-privacy-labels.md` describes blocking and Report as shipped, all in the same PR.
- **AC-19**: Everything works on iOS and Android with VoiceOver and TalkBack, 44pt touch targets and the largest text size. Each control's spoken name includes the username, and a confirmed block or unblock is spoken.

## Decision

**Chosen option**: Option 1: blocks are one more `/api/v1/me` resource, run by the follow write hook that exists.

`/me/blocked` gets a list, an idempotent `PUT` and an idempotent `DELETE` (both safe to repeat) over spec 0042's functions. In the app, `block` and `unblock` join the one table of follow actions, so they share its lock, toasts, session checks and cache updates.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.agents/skills/supabase/`) · `expo-router` (`.agents/skills/expo-router/`) · `tanstack-query` (`.agents/skills/tanstack-query/`) · `lucide-icons` (`.agents/skills/lucide-icons/`) · `react-native-testing` (`.agents/skills/react-native-testing/`) · `vitest` (`.agents/skills/vitest/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

### Data model sketch

No new table, column, function, grant or error code.

| Entity | Key | Used here | Cardinality |
|---|---|---|---|
| `user_blocks` | (`user_id`, `blocked_id`) | `created_at`, for the order only | accounts N:M accounts |
| `user_follows` | (`user_id`, `followed_id`) | both rows between the two people are deleted by a block | accounts N:M accounts |
| `profiles` | `user_id` | `username` | one per account |

### State transitions

| From | Event | To |
|---|---|---|
| any follow state either way | A blocks B | A blocked B, no follow or request either way |
| A blocked B | A blocks B again | no change, success |
| A blocked B | B blocks A | no change, B gets `not_found` |
| A blocked B | A unblocks B | no relation |
| no block | A unblocks B | no change, success |

### API surface

All under `/api/v1/me`, wrapped in `withV1` with `auth: "bearer"`, and `private, no-store`.

| Endpoint | Method | Calls | Key inputs | Success | Key errors |
|---|---|---|---|---|---|
| `/blocked` | GET | `my_blocked` | `page` (default 1) | `V1PeoplePage` | 400, 401, 500 |
| `/blocked/{userId}` | PUT | `block_user` | `userId` (GUID) | `{ ok: true }` | 404 `not_found`, 400, 401, 500 |
| `/blocked/{userId}` | DELETE | `unblock_user` | `userId` (GUID) | `{ ok: true }` | 400, 401, 500 |

- Reuse `v1PeopleQuerySchema`, `v1PeoplePageSchema`, `v1FollowParamsSchema`, `v1FollowActionOkSchema`, `readFollowList` and `followAnswer`.
- The two commands join `lib/auth/commands/follows.ts` through its `act`, and errors go through `classifyFollowError`. Blocking yourself is `BS005`, so 404.

### Cached profile

These rows extend spec 0046's table, with its rules for reads still running.

| Write | Answer | Cached change | Look up again when |
|---|---|---|---|
| block | ok | the profile under that username becomes `{ access: "blocked_by_you", userId, username }`, whatever was cached, even an error or no answer; library pages removed | never |
| block | 404 | none | always; the page shows what comes back |
| unblock | ok | none | always |

- The write path today only changes `full` and `limited` profiles (`isOtherProfile`). An unblock starts from `blocked_by_you`, so the path must let that one through.
- **A block while the library loads**: the server may have saved the block while the app still reads the next library page. That read answers 404, and the profile page would look the person up again. So the page holds that check while a write about the person runs. After a confirmed block the library is gone. After any other end the check runs if the library still answers 404.
- **Opened from the Blocked list**: the cached profile must say `blocked_by_you`, or it is looked up again first.
- If the lookup after an unblock meets the hourly cap, the page shows its existing cap message with Retry, and the unblock still stands.

| Write | Leaves these lists | Reloads |
|---|---|---|
| block | Following, Requested, Follow requests, Followers | those four and Blocked |
| unblock | Blocked | Blocked |

- After every finished write, failed ones included (except a 401), `profileSummaryKey` and the lists above are invalidated (marked old, so they reload).
- `leaveLists` today lowers the Follow requests total even for a person on a page not loaded yet. That is right for approve and decline, which prove a request waited. It is wrong for a block, which proves nothing, so a block lowers it only when the person was in the loaded pages.

### Mobile design

Files are in `apps/mobile/src/features/people/` unless a path says otherwise.

- **Actions**: `block` and `unblock` join `FOLLOW_ACTIONS` in `follow-cache.ts`. `FollowList` gains `blocked`. Block, Unblock and their questions are defined once in `follow-actions.ts`, for the profile and the lists.
- **404 on a block**: it settles as `hidden`, like a refused follow. A list adds the toast, since it has no page that changes.
- **Profile menu**: `Stack.Toolbar.Menu` on the right, on both platforms, with Report first and Block last, marked destructive. Android draws a menu button only from an image, so `MATERIAL_ICONS` gains `more_vert`. iOS uses the `ellipsis` symbol.
- **Row menu**: a small `native/person-menu` pair: SwiftUI's `Menu` and Material's `DropdownMenu`, both from `@expo/ui`, as `features/cards/native/card-menu.android.tsx` does. FlashList reuses rows, so any open state is keyed to the person.
- **While a write runs**: the "..." button stays on, in the header and on rows. Inside it only Block is off, since Report writes nothing. Approve, Decline, Remove and Unblock are off, as in spec 0046.
- **Blocked view**: the header stays as it is. Unblock sits where Follow does, outside `ProfileTop`'s single accessible element, above the "You blocked this person" panel. This and AC-1 replace "and nothing else" in spec 0044, AC-10.
- **Blocked screen**: `account/blocked.tsx` beside the other three, drawn by `PeopleList` with one action. It is not a deep link target.
- **Account row**: with a username, Blocked is the fourth row of the people group. Without one, Account uses its other layout (the username form first, no people rows), so there Blocked is a group of its own right after the email and Sign out, in both `account-form.tsx` and `account-form.android.tsx`.
- **Badge in Search**: only the search row gets "Blocked". `personBadge` also feeds the profile header, which must not gain it, since the panel under it already says so.
- **Report**: a pure function in core builds the `mailto:` address, with every part encoded. `useOpenLink` gains an optional failure handler, so Report can show its dialog in place of the toast. A `mailto:` is opened directly and never tested first, since iOS would need an extra permission entry to answer. The dialog names the address and the username but not the account ID, which nobody can copy by hand. Check it on a real iPhone with Mail removed, since iOS may show its own prompt instead of refusing.
- **Layout**: built from existing pieces. The row with the extra button and the blocked view with Unblock get their layout approved in the `/develop` plan (AGENTS.md section 3).

### Copy

In core, beside `FOLLOW_COPY`. `{name}` is the username. `{email}` is `CONTACT_EMAIL` and `{days}` is `USERNAME_REPORT_DAYS`.

| Where | Words |
|---|---|
| Menu button, spoken | More actions for {name} |
| Menu items | Report username · Block |
| Block question | Block {name}? · They won't be able to find your profile or follow you, and any follow between you ends. They won't be told. |
| Block dialog buttons | Cancel · Block |
| Button on the blocked view and rows | Unblock (spoken: Unblock {name}) |
| Unblock on the blocked view while busy, spoken | Saving, {name} |
| Unblock question | Unblock {name}? · They'll be able to find your profile again. Follows that ended won't come back. |
| Unblock dialog buttons | Cancel · Unblock |
| Confirmed, spoken | Blocked {name} · Unblocked {name} |
| Account row and screen title | Blocked |
| Empty list | You haven't blocked anyone |
| Search badge | Blocked |
| Block answered 404, in a list | We couldn't find that person. |
| Email subject | Report username: {name} |
| Email body | Username: {name} · Account ID: {userId} · What is wrong with this username? (one line each) |
| No mail app | Report {name} · Write to {email} with the username {name} and what is wrong with it. We look at every report within {days} days. · OK |

The signed out, loading and failed lines of the lists are spec 0046's, unchanged.

### Legal text

| Page and section | Words |
|---|---|
| `/terms`, Usernames, after the sentence about reporting by email | In the app, Report username in the menu on a profile opens that email for you. |
| `/privacy`, What we collect, a new last item | **Messages you send us:** if you email us, we receive your email address and what you write. A report started in the app also names the username and account ID you are reporting. We use it only to answer you and act on it. |
| `/privacy`, Why we use it, a new last item | To answer the messages you send us and act on reports. The legal basis is our legitimate interest in helping you and keeping BeStats safe (GDPR Art. 6(1)(f)). |
| `/privacy`, How long we keep it | We delete messages you send us within 12 months of settling them. |

The 12 months is a new constant in `packages/core/src/legal/operator.ts`, beside `DELETION_DAYS`, since legal facts live only there.

### Value sourcing

| Action | Value produced / displayed | Source |
|---|---|---|
| every route | the caller | the verified bearer token, then `auth.uid()` in the function |
| block, unblock, report | the other person's ID and name | `userId` and `username` of the loaded profile or list row |
| profile | which menu and buttons show | `access` of the cached profile |
| blocked view after a block | username and ID | the same cached profile; the server's `ok` confirms it |
| view after an unblock | everything shown | a new `find_profile` lookup |
| Blocked list | names, order, `total`, `nextPage` | `my_blocked`: `username`, `user_id`, `list_position`, exact count, as in spec 0046 |
| badge and Account row | waiting count | `total` of Follow requests, page 1 (spec 0046) |
| Account card | follow counts | `/me/profile/summary`, reloaded after each write |
| Account | whether the other three rows show | `username` of `/me/profile` |
| Search row | "Blocked" | `access` = `blocked_by_you` of the lookup |
| Report | address and days | `CONTACT_EMAIL` and `USERNAME_REPORT_DAYS` in `packages/core/src/legal/operator.ts` |
| `/privacy` | 12 months | the new constant in `operator.ts` (*Legal text*) |
| `/terms`, `/privacy` | last updated | `LEGAL_LAST_UPDATED`, set to the merge day |

### Key invariants

- The database decides every block. The app shows the blocked view only after a confirmed block or a lookup that says so.
- Nothing tells the blocked person: no answer, reason, count, log or message differs from a missing account.
- Unblocking never recreates a follow or a request.
- One write about a person runs at a time, whichever control started it.

### Security model

- A block belongs to the person who made it. Only they can read or end it. No route takes an owner ID, and the ID in the path only names the other side of the caller's own relation.
- Clients still hold no grant on `user_blocks` (spec 0042). No `security definer` function (one that runs with its owner's rights) is added or changed.
- Compliance scope: GDPR. Blocks are already in `/privacy` and the store answers (spec 0043). A report is an email the person sends from their own mail app, so BeStats stores nothing in its database and gains no processor in the app. No audit log is added: a history of blocks would be new personal data nobody needs.
- Accepted limits: `username_available` still says a blocker's name is taken (spec 0042). A blocked person's open app can keep pages it already loaded until it asks again. A new account gets around a block. Blocks have no daily cap, since each only reduces contact.

### Critical test scenarios

- Happy path: A and B follow each other. A blocks B from the profile, the page shows the blocked view with no lookup, and both follows are gone, verifies **AC-3**, **AC-4**, **AC-5**, **AC-17**.
- Seen from the other side: B looks A up, follows A, blocks A and reads A's library, and gets the answers of a random ID each time, verifies **AC-17**.
- Request row: A blocks someone whose request waits. The row leaves and the badge drops by one, verifies **AC-2**, **AC-5**.
- Unloaded page: A has more requests than one page and blocks a stranger from their profile. The badge does not drop, verifies **AC-5**.
- Block during a page load: the block is saved while the next library page is on its way and answers 404. The page ends on the blocked view with no lookup, also with the hourly cap already reached, verifies **AC-4**.
- Unblock: a private person comes back as the limited view with Follow, never Requested or Following, verifies **AC-9**.
- Unblock at the lookup cap: the page shows the cap message, and the Blocked list no longer has them, verifies **AC-9**.
- Blocked first: B's follower row for A is old, since A has blocked B. Block answers 404, the line shows and the list reloads, verifies **AC-7**.
- No username: an account without one blocks someone, then finds and ends the block through Account, verifies **AC-6**, **AC-10**.
- Timed out block: the server saved it but no answer came. Retry succeeds and the blocked view shows, verifies **AC-15**.
- Race: Follow and Block on the same person in two tabs. The second control is off until the first write ends, verifies **AC-15**.
- No mail app: Report shows the dialog with the address, verifies **AC-14**.
- Access: C cannot end A's block of B, and no token gets 401, verifies **AC-16**, **AC-17**.

## Build plan

Ordered for the Tracer Bullet approach: blocking and unblocking one person from their profile works end to end first. No migration ships with it.

1. Add the copy, questions and `blocked` contracts in core, the two commands, and `PUT` and `DELETE /me/blocked/{userId}` with route tests. Satisfies **AC-7**, **AC-16**.
2. Add `block` and `unblock` to the action table, with the cached profile and list rules and their tests. Satisfies **AC-4**, **AC-5**, **AC-9**, **AC-15**.
3. Add the header menu with Block, and Unblock on the blocked view. Run it on the iOS simulator and the Android emulator early, since the header menu is new to the app. Satisfies **AC-1**, **AC-3**, **AC-4**, **AC-6**, **AC-7**, **AC-8**.
4. Add `GET /me/blocked`, the Blocked screen and its Account row. Satisfies **AC-8**, **AC-9**, **AC-10**, **AC-11**, **AC-16**.
5. Add the row menu to Followers and Follow requests. Satisfies **AC-2**, **AC-3**, **AC-5**, **AC-7**.
6. Add Report to both menus with its email and the dialog. Satisfies **AC-1**, **AC-2**, **AC-13**, **AC-14**.
7. Add the Blocked badge to the search row. Satisfies **AC-12**.
8. Extend the local database suites (`pnpm api:local`) with the block scenarios, sent through the routes, and the route lists in `routes.test.ts` and `with-v1.test.ts`. Satisfies **AC-16**, **AC-17**.
9. Update `/terms`, `/privacy`, `LEGAL_LAST_UPDATED` and `docs/store-privacy-labels.md`. Satisfies **AC-18**.
10. Check both platforms with a screen reader and the largest text. Update root `AGENTS.md` section 1, `apps/server/app/AGENTS.md`, `apps/server/lib/auth/AGENTS.md` and the `people` and `account` feature files, and run section 13's checks. Satisfies **AC-16**, **AC-19**.

## Consequences

**Positive**:
- Someone who keeps asking after a decline can be stopped for good.
- The app has blocking and reporting inside it, which store reviewers look for when users can see each other's text.
- No migration, so nothing has to reach the production database before the merge.

**Negative / tradeoffs**:
- The follow action table now also covers blocks, so its name says less than it does.
- Block is one tap deeper than Follow, inside a menu.
- Each unblock on a profile spends one of the 300 hourly lookups.
- Reports arrive in a mailbox: no queue, no status and no count. The operator must delete settled ones within 12 months, by hand.
- Without a mail app, the person has to copy the address by hand.
- The report email shows the reporter another person's account ID. It grants nothing, but it is one more place the ID appears.

**Neutral**:
- The routes are additions, so `MIN_APP_VERSION` stays.
- The legal pages update when the server deploys, so they may name Report shortly before everyone's app has it.

## Follow-up

- [ ] Operator: set a yearly reminder to delete settled messages, since `/privacy` now promises it.
- [ ] If reports become frequent, replace the email with a stored report and a way to work through them.
- [ ] After this ships, Social (S1 to S6) is complete. Check the App Store and Google Play rules on user content as they read then, before the next store submission.
