# Following and follow requests (scope S5, spec 0046)

## Goal

People can follow each other in the app. A profile gets a Follow button, Account gets Follow requests, Followers and Following, and the Account tab shows how many requests wait. The design is [spec 0046](../docs/specs/0046-following-follow-requests/index.md). This plan adds the layout and the build details. Done when AC-1 to AC-20 hold on the local stack, the iOS simulator and an Android emulator. There is no migration.

## Inspected code

- Database: the follow functions and four `my_*` lists of spec 0042, and their generated types in `packages/core/src/supabase/database.types.ts`.
- Core: `src/api/v1/{people,profile,errors,browse}.ts`, `src/people/profile-page.ts`, `src/tracking/messages.ts`.
- Server: `lib/api/v1/{with-v1,tracking,auth-fail,log}.ts`, `lib/auth/supabase-error.ts`, `lib/auth/commands/{find-profile,visibility}.ts`, `lib/tracking/library-lists.ts` (`readCounted`), `app/api/v1/profiles/`, `app/api/v1/profiles.local.ts`, and the cache test in `with-v1.test.ts`.
- App: `features/people/`, `features/account/` (screen, card, visibility gate, signals, sheet, native forms and rows), `features/tracking/{tracking,haptics}.ts`, `features/library/library-grid.tsx`, `lib/{api,query-client,offline}.ts`, `ui/{toast,centered-state,grid-list}.tsx`, `ui/native/{platform-button,segments}`, the tabs layout and the tab stack.
- Expo Router 58's installed types for `NativeTabs.Trigger.Badge` (`children` text, `hidden`).

## Skills used

`develop`, `supabase`, `expo-router`, `tanstack-query`, `react-native-testing`, `vitest`.

## Layout (needs your approval, no screen has this yet)

```
Profile, public                            Profile, private, they asked to follow you
+--------------------------------------+   +--------------------------------------+
| <              Profile               |   | <              Profile               |
| +----------------------------------+ |   | +----------------------------------+ |
| | anna                    (Public) | |   | | anna                   (Private) | |
| | Follows you                      | |   | | Followers 12   Following 8       | |
| | Followers 12   Following 8       | |   | +----------------------------------+ |
| +----------------------------------+ |   | +----------------------------------+ |
| +----------------------------------+ |   | | anna asked to follow you         | |
| |  120   |  2,310   |  41  |   9   | |   | | [   Approve   ] [   Decline   ]  | |
| | Movies | Episodes | Shows| Games | |   | +----------------------------------+ |
| +----------------------------------+ |   | [             Requested            ] |
| [              Follow              ] |   |                                      |
|   [ Shows  |  Movies  |  Games  ]    |   |        This profile is private       |
|   [ Up next | Upcoming | Watched ]   |   |             Request sent             |
|     posters, as today                |   |                                      |
+--------------------------------------+   +--------------------------------------+

Account                                    Follow requests
+--------------------------------------+   +--------------------------------------+
| Account                              |   | <          Follow requests           |
| +----------------------------------+ |   | +----------------------------------+ |
| | your profile card              > | |   | | anna        [Approve] [Decline]  | |
| | Sign out                         | |   | +----------------------------------+ |
| +----------------------------------+ |   | +----------------------------------+ |
| +----------------------------------+ |   | | tom         [Approve] [Decline]  | |
| | Follow requests              3 > | |   | +----------------------------------+ |
| | Followers                      > | |   +--------------------------------------+
| | Following                      > | |
| +----------------------------------+ |   Following
| | Username, Visibility, the rest   | |   +--------------------------------------+
| +----------------------------------+ |   | <             Following              |
|                                      |   |   [   Following   |   Requested   ]   |
| Home   Library   Account(3)   Search |   | | anna                  [Unfollow] | |
+--------------------------------------+   +--------------------------------------+
```

- Follow is the filled button, full width. Requested and Following are the plain glass button (outlined on Android), so the filled one always means "not following yet".
- "Follows you" sits under the username in the header panel. The request panel sits between the counts and the button.
- A list row is the flat panel People search already uses. The name opens the profile. The buttons are beside it, at least 44pt tall. At the accessibility text sizes they go under the name, so a long name wraps.
- Followers rows have Remove. Requested rows have Cancel. Followers and Follow requests have no segments.
- The segments on Following scroll away with the list, and are as tall as the Shows, Movies, Games switch.
- Loading is a column of row skeletons. Empty, error and signed out use the shared state panel. A failed next page keeps the rows and shows a line with Retry at the foot.
- The three rows in Account are their own group, right under the card.

## Decisions and assumptions

Details the spec leaves to the build:

1. **Decline on the profile asks first too.** AC-10 names the lists. The answer cannot be undone from either place, so both ask the same question.
2. **Busy belongs to the person, not the screen.** The same profile can be open in two tabs and in a list, so every control reads one shared "a write to this person runs" flag. Two opposite writes to one person can then never race.
3. **Retry never crosses accounts.** The toast's Retry only runs while the same user is still signed in.
4. **An ended session shows no second message.** The app already opens Sign in with its notice, so the follow adds no toast and no buzz.
5. **Any profile lookup still waiting for its first answer is reset after a write**, whoever it is for, because with no answer the app cannot know whose it is. This can cost one extra lookup, and only in that moment.
6. **The visibility gate forgets the page it opened over once its sheet closes.** Without this, a later sheet opened by Follow over the same page would be saved as Not now.
7. **`PlatformButton` gains an optional spoken hint**, for "Cancels your request" and "Unfollows". Android has no separate hint, so it joins the spoken name, as the Account rows do.
8. **One list wrapper.** The lists are single column, which no wrapper covers, so `people-list.tsx` uses FlashList directly, and `apps/mobile/AGENTS.md` names it as the second exception.
9. **The server ships before the app**, since an app that asks for the new routes on an older server gets errors. Nothing in the old app breaks.
10. Branch `feat/following-follow-requests` off `main`, small conventional commits that each build. The spec, the scope change and this plan are the first commit.
11. **Not part of this approval:** opening or merging the PR, deploying the server, the version bump. Each is asked separately.

## Expected files

- Core: `src/api/v1/people.ts` (follow answer, page query, people page, ID path), new `src/people/follow.ts` (error words, error table, copy, badge text), `src/people/profile-page.ts` ("Follows you" in the spoken sentence), and tests.
- Server: new `lib/auth/commands/follows.ts`, `lib/auth/supabase-error.ts`, `lib/tracking/library-lists.ts` (`pageSize`); new routes `app/api/v1/me/{following,followers,follow-requests,sent-requests}/route.ts` and `me/{following,followers,follow-requests}/[userId]/route.ts`; new `follows.test.ts` and `follows.local.ts`; the call ceiling and route lists the existing tests hold.
- App, new: `features/people/{follows.ts,follow-cache.ts,follow-button.tsx,follow-request-panel.tsx,people-list.tsx,follow-lists.tsx}` with tests, and routes `account/{follow-requests,followers,following}.tsx`.
- App, changed: `features/people/{people.ts,profile-screen.tsx}`, `features/account/{account.ts,account-screen.tsx,visibility-gate-signals.ts,visibility-sheet-gate.tsx}`, `features/account/native/{account-form-model.ts,account-form*,grouped-rows*}`, `ui/native/platform-button*`, `(tabs)/_layout.tsx` and the tab stack's `_layout.tsx`.
- Docs: root `AGENTS.md` section 1, `apps/mobile/AGENTS.md`, `apps/server/app/AGENTS.md`, `apps/server/lib/auth/AGENTS.md`, `features/{people,account}/AGENTS.md`, the spec's status and ticks, the scope boxes.

## Requirements

Build in the order of the spec's build plan:

1. Follow and unfollow on the server, with contracts, words and tests.
2. The write hook, the cached profile table, and the button on both views. Run on the simulator.
3. Follow before a visibility choice.
4. The four list routes.
5. Approve, decline and remove.
6. The shared list, three screens and the Account rows.
7. "Follows you" and the request panel.
8. The tab badge, the refresh on return, and the reload after going public.
9. The access matrix against the local database.
10. Both platforms with a screen reader and the largest text, the `AGENTS.md` files, and the checks.

## Security considerations

- Every route is bearer only through `withV1` and answers `private, no-store`. The caller is the token's user. The ID in the path only names the other person, and Postgres checks the relation again.
- No answer, reason, count or log ever says "declined". Rows are parsed down to the ID and the username, so `list_position` never leaves the server.
- A block, a missing account and an owner who has not chosen give one and the same 404.
- Logs carry the route name and an error code only.
- Follow lists are never saved to the phone's disk, and sign out wipes them. A follow waiting on the visibility sheet stays in memory, is tied to the signed in user, and is dropped at sign out.
- No legal text changes: `/privacy`, `/terms` and the store answers already describe follows (spec 0043).

## Acceptance criteria

AC-1 to AC-20 in spec 0046.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm api:local`. `pnpm test:db` is not needed, since the database does not change.

## Manual test steps

On the local stack (`pnpm dev:docker`), with A signed in on the phone and B a second account. iOS simulator first, then Android:

1. Open public B and tap Follow. Expect Following and one more follower, with no reload of the page. (AC-2, AC-4)
2. Tap Following. Expect Follow at once, no question. (AC-3)
3. Make B private, pull to refresh, tap Follow. Expect Requested and "Request sent". Tap it, expect Follow. Ask again. (AC-2, AC-3)
4. Sign in as B. Expect a 1 on the Account tab and on the row. Open the list, tap A, expect the request panel. (AC-7, AC-8, AC-14)
5. Decline A. Expect a question first, then the row and the badge gone. As A, expect Requested still, on the profile and in the list. (AC-10, AC-12)
6. Cancel and ask again as A, approve as B. As A pull to refresh, expect B's library. (AC-2, AC-10)
7. As A, unfollow private B. Expect a question, then the private view. (AC-3)
8. As B, open Followers and remove A after A follows again. (AC-10)
9. With A never having chosen a visibility: tap Follow, expect the sheet. Close it, expect no follow. Tap again and choose, expect one follow. (AC-5)
10. Cancel a request in the database while B's list is open, then tap Approve. Expect "This request is no longer waiting." (AC-11)
11. Fill the log with 100 rows for A and tap Follow. Expect the limit line, and the button still reads Follow. (AC-6)
12. Go offline. Tap Follow, expect Retry in the toast. Open a list never loaded, expect the error with Retry. (AC-13, AC-17)
13. As B with a waiting request, switch to Public in Account. Expect the badge gone and one more follower. (AC-16)
14. Put the app in the background for over a minute while a request arrives, then return. Expect the badge. (AC-15)
15. Largest text size, then VoiceOver and TalkBack: every row button says the name. (AC-20)
