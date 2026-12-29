# Blocking (scope S6, spec 0047)

## Goal

You can block someone from their profile, or from a row in Followers or Follow requests, and unblock them from a new Blocked list in Account. The same menu has Report username, which opens a ready made email. The design is [spec 0047](../docs/specs/0047-blocking/index.md). This plan adds the layout and the build details. Done when AC-1 to AC-19 hold on the local stack, the iOS simulator and an Android emulator. There is no migration.

## Inspected code

- Database: `block_user`, `unblock_user`, `my_blocked`, `lock_profile_pair` and `profile_access` in `supabase/migrations/20261219120000_social_helpers_and_enums.sql`, and their generated types. All three functions are granted to signed in users already. Unblocking someone who is gone or was never blocked succeeds, as the spec's state table says.
- Core: `src/people/{follow,profile-page}.ts`, `src/api/v1/people.ts`, `src/legal/operator.ts`.
- Server: `lib/auth/commands/follows.ts`, `lib/api/v1/follows.ts`, `lib/auth/supabase-error.ts`, the `me/followers` routes, `me/follows.test.ts`, `follows.local.ts`, `app/terms/page.tsx`, `app/privacy/page.tsx`, `docs/store-privacy-labels.md`.
- App: all of `features/people/`, `features/account/{account-screen.tsx,account-people.ts}` and its native forms, `features/cards/native/card-menu*`, `features/search/search-toolbar.tsx`, `ui/open-link.ts`, `ui/icons/material-icons.ts`, `ui/native/platform-button*`, the tab stack's `_layout.tsx`.
- Expo Router 58's installed `Stack.Toolbar.Menu`, on both platforms. Android draws the root menu only when it gets an image, supports `disabled` and `destructive` on each action, and needs `@expo/ui`, which the app has.
- `@expo/ui`'s installed `Menu` (SwiftUI) and `DropdownMenu` (Compose).

## Skills used

`develop`, `supabase`, `expo-router`, `tanstack-query`, `lucide-icons`, `react-native-testing`, `vitest`.

## Layout (needs your approval, no screen has these yet)

```
Profile, with the menu open                Profile, someone you blocked
+--------------------------------------+   +--------------------------------------+
| <              Profile          (...)|   | <              Profile          (...)|
| +-------------------+--------------+ |   | +----------------------------------+ |
| | anna              | Report       | |   | | anna                             | |
| | Followers 12   Fo | username     | |   | +----------------------------------+ |
| +-------------------| Block  (red) | |   | [             Unblock              ] |
| +-------------------+--------------+ |   |                                      |
| |  120   |  2,310   |  41  |   9   | |   |        You blocked this person       |
| +----------------------------------+ |   |                                      |
| [              Follow              ] |   |   (...) holds Report username alone  |
+--------------------------------------+   +--------------------------------------+

Followers                                  Follow requests
+--------------------------------------+   +--------------------------------------+
| <             Followers              |   | <          Follow requests           |
| +----------------------------------+ |   | +----------------------------------+ |
| | anna             [Remove]  (...) | |   | | anna                             | |
| +----------------------------------+ |   | | [Approve] [Decline]  (...)       | |
+--------------------------------------+   | +----------------------------------+ |
                                           +--------------------------------------+

Blocked                                    Account, with a username
+--------------------------------------+   +----------------------------------+
| <              Blocked               |   | Follow requests              3 > |
| +----------------------------------+ |   | Followers                      > |
| | anna                   [Unblock] | |   | Following                      > |
| +----------------------------------+ |   | Blocked                        > |
+--------------------------------------+   +----------------------------------+

Search, People                             Account, no username yet
+----------------------------------+       +----------------------------------+
| anna                (Blocked)  > |       | Username form                    |
+----------------------------------+       +----------------------------------+
                                           | your email, Sign out             |
                                           +----------------------------------+
                                           | Blocked                        > |
                                           +----------------------------------+
```

- The "..." in the header is the platform's own menu button. On a row it is a plain round button without a border, at least 44pt (48dp on Android).
- **A Follow requests row will often take two lines.** Approve, Decline and "..." need about 250pt, so on most phones only a very short name still fits beside them. The row wraps under the name as it does today for long names. Followers and Blocked rows stay on one line for ordinary names.
- Unblock is the plain glass button (outlined on Android), full width on the profile, where Follow sits. Filled still always means "not following yet".
- Every question is the platform's dialog, with Cancel and one destructive button.

## Decisions and assumptions

Details the spec leaves to the build:

1. **The new cached profile counts as fresh.** After a block the app knows the whole view from a confirmed answer, so its age starts at that moment. Keeping the old age would make the Search row spend a lookup sooner.
2. **The person's own lookup is written, never reset.** Today a lookup with no answer yet is started again after a write. For the blocked person's own name it is stopped and replaced with the blocked view, or the block would spend a lookup. Other people's running lookups keep today's rule.
3. **The library check waits, then runs.** While any write about the person runs, a library answer of 404 shows the loading rows. If the write ends without a block, the check runs then.
4. **The list says "We couldn't find that person", not the write hook.** `onSettled` also gets the write, so `PeopleList` adds the toast for a block that answered 404, and the profile page stays silent.
5. **Blocked joins the rows Account already hands its forms.** With no username that group holds Blocked alone, and both forms draw it after the email and Sign out. No new field in the form model.
6. **Unblock asks in the destructive style too**, since it shares `askFirst` with the other questions.
7. **New files keep the screens small.** `profile-screen.tsx` is at 268 of its 300 lines, so the header menu and the Unblock button each get a file.
8. **Email line breaks are `%0D%0A`**, as the `mailto:` standard asks.
9. **`LEGAL_LAST_UPDATED` is set to the day I build it**, and corrected in the last commit if the merge falls on another day. `docs/store-privacy-labels.md` names the same date, which a test checks.
10. **The server ships before the app**, since an app that asks for the new routes on an older server gets errors.
11. Branch `feat/blocking` off `main`, small conventional commits that each build. The spec, the scope change and this plan are the first commit.
12. **Not part of this approval:** pushing, opening or merging the PR, deploying the server, the version bump. Each is asked separately.

## Expected files

- Core: `src/people/follow.ts` (block and report words, questions, the email address builder), `src/people/profile-page.ts` (the Search row's badge and spoken name), `src/legal/operator.ts` (the 12 months), and tests.
- Server, new: `app/api/v1/me/blocked/route.ts`, `me/blocked/[userId]/route.ts`, `app/api/v1/blocks.local.ts`. Changed: `lib/auth/commands/follows.ts`, `lib/api/v1/follows.ts`, `me/follows.test.ts`, the route lists in `routes.test.ts` and `with-v1.test.ts`, `app/terms/page.tsx`, `app/privacy/page.tsx` and their tests.
- App, new: `features/people/{person-toolbar,unblock-button}.tsx`, `features/people/report-username.ts`, `features/people/native/person-menu{.tsx,.android.tsx,-props.ts}`, the route `account/blocked.tsx`, `assets/icons/more_vert.xml`, and tests.
- App, changed: `features/people/{people.ts,follow-cache.ts,follows.ts,follow-actions.ts,follow-lists.tsx,people-list.tsx,people-results.tsx,profile-screen.tsx,profile-library.tsx}`, `features/account/{account-people.ts,account-screen.tsx}`, `features/account/native/{account-form-model.ts,account-form.tsx,account-form.android.tsx}`, `ui/open-link.ts`, `ui/icons/material-icons.ts`, the tab stack's `_layout.tsx`, and tests.
- Docs: root `AGENTS.md` section 1, `apps/mobile/AGENTS.md`, `apps/server/app/AGENTS.md`, `apps/server/lib/auth/AGENTS.md`, `features/{people,account}/AGENTS.md`, `docs/store-privacy-labels.md`, the spec's status and ticks, the scope boxes.

## Requirements

Build in the order of the spec's build plan:

1. The words, the two commands, `PUT` and `DELETE /me/blocked/{userId}`, with route tests.
2. `block` and `unblock` in the action table, the cached profile and list rules, with tests.
3. The header menu with Block, and Unblock on the blocked view. Run it on both platforms before going on, since the header menu is new to the app.
4. `GET /me/blocked`, the Blocked screen and its Account row.
5. The row menu in Followers and Follow requests.
6. Report in both menus, with its email and the dialog.
7. The Blocked badge in Search.
8. The block scenarios on the local database, through the routes.
9. `/terms`, `/privacy`, `LEGAL_LAST_UPDATED` and the store answers.
10. Both platforms with a screen reader and the largest text, the `AGENTS.md` files, and the checks.

## Security considerations

- Every route is bearer only through `withV1` and answers `private, no-store`. The caller is the token's user. The ID in the path only names the other side of the caller's own relation, and Postgres decides again.
- Nothing tells the blocked person. Every answer they get is the one a missing account gives, and a test compares the two in full.
- Rows are parsed down to the ID and the username, so no position or time leaves the server. Logs carry the route name and an error code only.
- The Blocked list is never saved to the phone's disk, and sign out wipes it, like the other lists.
- A block whose user signed out before the answer changes nothing and cannot be retried for the next user.
- The report email is sent by the person from their own mail app. BeStats stores nothing in its database and gains no processor in the app.
- No migration, grant, policy or `security definer` function changes.

## Acceptance criteria

AC-1 to AC-19 in spec 0047.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm api:local`. `pnpm test:db` is not needed, since the database does not change.

## Manual test steps

On the local stack (`pnpm dev:docker`), with A signed in on the phone and B a second account. iOS simulator first, then Android:

1. A and B follow each other. Open B's profile, tap "...", then Block. Expect the question. Cancel, expect no change. Block again and confirm: expect "You blocked this person" and Unblock at once. (AC-1, AC-3, AC-4)
2. Open Followers and Following. Expect B in neither, and lower counts on the card. (AC-5)
3. Sign in as B and look A up. Expect "No one with that username", as for a name nobody has. (AC-17)
4. As A, find B in Search. Expect the Blocked badge. Open the profile, tap "...", expect Report username alone. (AC-1, AC-12)
5. Open Account, Blocked. Expect B. Tap the name, expect the blocked view. Go back, tap Unblock and confirm. Expect the row gone and the empty line. (AC-8, AC-9, AC-10, AC-11)
6. Block B again and unblock from the profile. Expect the ordinary profile with Follow. (AC-9)
7. With B private and asking to follow A, open Follow requests and block B from the row's "...". Expect the row and the badge gone. (AC-2, AC-5)
8. Have B block A in the database while A's Followers list still shows B. Block B from the row. Expect "We couldn't find that person." and a reload. (AC-7)
9. Use an account with no username: block B from Search, then unblock through Account. (AC-6, AC-10)
10. Go offline and block. Expect the old view and a toast with Retry. Go online, tap Retry, expect the blocked view. (AC-15)
11. Tap Report username. The simulator has no mail app, so expect the dialog with the address. On a real iPhone and an Android emulator with a mail app, expect a new email with the username and account ID. (AC-13, AC-14)
12. Open `/terms` and `/privacy`. Expect the new lines and the new date. (AC-18)
13. Largest text size, then VoiceOver and TalkBack: every "...", Block and Unblock names the person, and a finished block is spoken. (AC-19)

The check on a real iPhone with Mail removed needs your phone, so I will leave that one to you.
