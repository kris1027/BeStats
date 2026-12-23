# People search and profile pages (scope S4, spec 0044)

## Goal

Search gets a fourth segment, People: type an exact username, get one row, tap it, and see that person's profile as its owner allows. The design is [spec 0044](../docs/specs/0044-people-search-profile-pages/index.md). This plan adds the layout, the build details and five small corrections the code asked for (Decisions, 1 to 5). Done when AC-1 to AC-20 hold on the local stack, the iOS simulator and an Android emulator.

## Inspected code

- Database: `get_profile`, `my_profile`, `profile_movies`, `profile_shows`, `profile_games`, `require_library_access` and `follow_user` (the log and cap to copy) in `supabase/schemas/05-functions.sql`; `user_follow_log` in `02-tables.sql` and `04-policies.sql`; suites 010, 020, 030, 140, 200, 210, 230 and 260.
- Core: `src/api/v1/{people,profile,library,errors}.ts`, `src/people/profile-card.ts`, `src/auth/username.ts`, `src/catalog/{library-list,library-card}.ts`, `src/tv/{library-page,ratings}.ts`, `src/tracking/messages.ts`, `src/legal/operator.ts`.
- Server: `lib/tracking/{library-lists,game-library}.ts`, `lib/api/v1/{library,with-v1,log}.ts`, `lib/auth/commands/profile-summary.ts`, `app/api/v1/me/{library,profile/summary}/route.ts`, `app/api/v1/cross-user.local.ts`, `app/privacy/page.tsx`, `lib/legal/boundary.test.ts`.
- App: `features/search/search-screen.tsx`, `features/catalog/{media-switch,media-options,media-type}`, `features/library/` (screen, header, states, card, card view), `features/people/`, `features/cards/{card-face,card-link,card-overlay,poster-card}`, `features/account/{profile-card,account-profile-card}`, `lib/query-client.ts`, `app/(tabs)/(index,search,library,account)/_layout.tsx`, `app/+native-intent.tsx`.

## Skills used

`develop`, `supabase`, `supabase-postgres-best-practices`, `expo-router`, `tanstack-query`, `react-native-testing`, `vitest`.

## Layout (needs your approval, no screen has this yet)

```
Search, People                             Full profile
+--------------------------------------+   +--------------------------------------+
|                Search                |   | <              Profile               |
| [ Shows | Movies | Games | People ]  |   | +----------------------------------+ |
|                                      |   | | anna                   ( Public )| |
| +----------------------------------+ |   | | Followers 12   Following 8       | |
| | anna               Public      > | |   | +----------------------------------+ |
| +----------------------------------+ |   | +----------------------------------+ |
|                                      |   | |  120   |  2,310   |  41  |   9   | |
|                                      |   | | Movies | Episodes | Shows| Games | |
|                                      |   | +----------------------------------+ |
|                                      |   |   [ Shows  |  Movies  |  Games  ]    |
|                                      |   |   [ Up next | Upcoming | Watched ]   |
|                                      |   |  +------+   +------+   +------+      |
|                                      |   |  |(8.5) |   |      |   |(7.0) |      |
|                                      |   |  |S02E05|   |S01E01|   |S04E02|      |
| ( Find people by exact username )    |   |  +------+   +------+   +------+      |
+--------------------------------------+   |  Name       Name       Name          |
                                           +--------------------------------------+

Private, not yours to see                  Blocked by you
+--------------------------------------+   +--------------------------------------+
| <              Profile               |   | <              Profile               |
| +----------------------------------+ |   | +----------------------------------+ |
| | anna                  ( Private )| |   | | anna                             | |
| | Followers 12   Following 8       | |   | +----------------------------------+ |
| +----------------------------------+ |   |                                      |
|        This profile is private       |   |        You blocked this person       |
|             Request sent             |   |                                      |
+--------------------------------------+   +--------------------------------------+
```

- The header and the stat strip are two flat grouped panels, reusing S3's pieces.
- Everything scrolls as one list. The two segmented controls scroll with it, not pinned as in Library, because the page already has a native bar with Back.
- The bar's title is the word Profile. The username is the large text under it.
- Cards are the Library's posters: the owner's score ring in cyan top left, the pill at the foot, the name below. No button, no long press menu, no community rating.
- An Upcoming show prints its date in the pill and the episode code under its name, exactly as your Library splits it. The next episode's name, Finished or Caught up, and Started or Finished months do not show.
- People before you type anything: a panel, "Find people", "Type someone's exact username.".
- Signed out People: a panel, "Sign in to find people", with a Sign in button.
- Not found, cap reached and failed read each use the shared state panel. Only the failed read and the cap on a profile page have a button (Retry); on the cap in Search you simply type again later.
- Account's card gets a chevron and opens your own profile.

## Decisions and assumptions

Corrections to the spec's wording, none of which changes what a user sees or may see:

1. **One route folder for both addresses.** Next.js refuses two names for the same dynamic segment, so `[username]` and `[userId]/library` cannot sit side by side. Both live under `app/api/v1/profiles/[profile]/`. The URLs and errors stay exactly as the spec says.
2. **The contract is named `v1PersonProfileSchema`.** `v1ProfileSchema` already exists in core for `GET /me/profile`, and two types called `V1Profile` would invite a wrong import.
3. **The store answers file gets its date line changed.** AC-19 says `docs/store-privacy-labels.md` stays as it is, but `boundary.test.ts` fails unless it records the current `LEGAL_LAST_UPDATED`. Only that line moves. The answers stay.
4. **Words that say "your" get a version for someone else.** The shared copy reads "Checked your 500 most recent shows", "Your list didn't load" and, to a screen reader, "Your score". A profile uses "Checked the 500 most recent shows", "This list didn't load" and "Their score" ("Your score" on your own).
5. **Existing pgTAP suites move from `get_profile` to `find_profile`** (210, 230, and the parity checks in 260), since a client may no longer run the first. No assertion is dropped.

Details the spec leaves to the build:

6. **Profiles are never written to the phone's disk.** The app saves its query cache for 24 hours for offline use. Someone else's library should not stay readable there after they go private, so `shouldPersistQuery` leaves out every people query. The cost: no profile shows offline after a restart.
7. **Access lost refetches by itself once.** When a library read answers not found, the app drops that person's cached pages and looks the profile up again. If the library is still not found after a fresh full answer, it shows an error with Retry, so a disagreement can never loop and eat the hourly cap.
8. **A refresh that fails replaces the page** with the error panel, as Library does, since old cards might no longer be yours to see.
9. **Known limit:** marking a title from your own profile page does not update that page until you pull to refresh or come back later, since a refetch of the header would spend a lookup.
10. `search-screen.tsx` is close to its 300 line limit, so its Filters toolbar moves to its own file, and People's body is `people-results.tsx`.
11. Branch `feat/people-search-profile-pages` off `main`, small conventional commits that each build, this plan in the first one.
12. **Not part of this approval:** pushing the migration to production, opening or merging the PR, deploying the server, the version bump. Each is asked separately.

## Expected files

- Database: `supabase/schemas/02-tables.sql`, `04-policies.sql`, `05-functions.sql`; one new `supabase/migrations/<timestamp>_profile_lookup_cap.sql`; new `supabase/tests/270-profile-lookup.test.sql`; suites 010, 020, 030, 140, 200, 210, 230, 260; `packages/core/src/supabase/database.types.ts` (generated).
- Core: `src/api/v1/people.ts` (profile union, library query and page), new `src/people/profile-page.ts` (the copy), `src/people/profile-card.ts`, `src/legal/operator.ts` (the date), and tests.
- Server: new `app/api/v1/profiles/[profile]/route.ts` and `[profile]/library/route.ts` with tests, a lookup command beside `profile-summary.ts`, new `lib/tracking/library-source.ts` (owner and profile row sources), `lib/tracking/{library-lists,game-library}.ts`, `lib/api/v1/library.ts` and new `lib/api/v1/profile-library.ts`, `app/privacy/page.tsx`, `cross-user.local.ts`, and the route and call ceiling lists.
- App: new route `users/[username].tsx`, the tab `_layout.tsx`; new `features/people/{people.ts,people-results.tsx,profile-screen.tsx,profile-library.tsx,profile-card-view.ts,profile-library-card.tsx}` with tests; `profile-header.tsx`; `features/search/search-screen.tsx` and its new toolbar file; `features/catalog/{media-switch,media-options}`; `features/library/library-header.tsx`; `features/account/profile-card.tsx` and the forms that host it; `lib/query-client.ts`.
- Docs: `supabase/AGENTS.md`, `apps/server/app/AGENTS.md`, `apps/server/lib/tracking/AGENTS.md`, `apps/mobile/AGENTS.md`, `features/{people,search,account}/AGENTS.md`, `packages/core/AGENTS.md`, `docs/store-privacy-labels.md` (date line), the scope boxes, the spec's build plan ticks.

## Requirements

Build in the order of the spec's build plan:

1. The cap: table, `find_profile`, `BS009`, the revoke, pgTAP, types. Applied to the local stack and checked there.
2. The lookup route and its contract.
3. The People segment end to end on the simulator.
4. The profile screen with its limited, blocked and not found views.
5. The row source. First the refactor alone, with every existing library test green and untouched, then the profile source and its route.
6. The profile library in the app, access lost, and the Account card's link.
7. `/privacy` and `LEGAL_LAST_UPDATED`.
8. The `AGENTS.md` files and the checks.

## Security considerations

- `find_profile` and the library functions take the viewer from `auth.uid()`. Both routes are bearer only through `withV1` and answer `private, no-store`. A user ID in a URL grants nothing, since every function checks access again.
- `authenticated` loses `get_profile`, so the cap has no way around it. `my_profile` keeps working, because it runs with its owner's rights (already proven in 260).
- The lookup log holds who and when, never the name. No client role can read or write it. Account deletion removes it.
- `BS005` ends a library request as 404, never as an empty page.
- Rows from the profile functions are parsed with Zod. Show seasons stay on the server. No time from the owner's history is ever read on this path.
- Logs carry the route name and an error code only. Sign out wipes every people query, and none reaches the disk.

## Acceptance criteria

AC-1 to AC-20 in spec 0044.

## Automated checks

`pnpm exec supabase db reset` (wipes the local database only), `pnpm test:db`, `pnpm db:types:check`, `pnpm api:local`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.

## Manual test steps

On the local stack (`pnpm dev:docker`), with user A signed in and user B public with some marks. iOS simulator first, then Android:

1. Open Search. Expect Shows, Movies, Games, People. Choose People: the placeholder changes, Filters goes away, the typed text stays. Home and Library still have three segments. (AC-1)
2. Type part of B's name, expect "No one with that username". Type the whole name in capitals, expect one row. Type your own name, expect "You". (AC-2)
3. Tap B's row. Expect the counts, the library and B's scores in cyan, with no community rating and no month line. Tap a card, expect its title page. Go back to Search, expect the text and People kept. (AC-4, AC-5, AC-7, AC-8)
4. Open your own profile from Account and compare each page with your Library tab: same titles, same order. (AC-6)
5. Make B private. Pull to refresh on B's profile, expect the private view. (AC-9)
6. Open B's profile while public, make B private, then switch page. Expect the private view, never an empty library. (AC-13)
7. Block B in the database. Expect only the name and "You blocked this person". As B, look A up, expect not found. (AC-2, AC-10)
8. Fill the log with 300 rows for A. Look someone up, expect "Too many lookups. Try again in a while.". Age one row past an hour, expect it to work. (AC-14, AC-15)
9. Stop the catalog (a bad TMDB token). Expect Watched movies to list failed cards and Up next to show the error with Retry. (AC-12)
10. Sign out. Expect People to show the sign in panel. (AC-3)
11. Largest text size and VoiceOver on the profile. Expect nothing clipped, and the header read as one sentence. (AGENTS.md section 3)
12. Open `/privacy`. Expect the hourly lookup limit and the new date. (AC-19)
