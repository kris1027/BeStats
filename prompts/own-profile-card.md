# Your own profile card (scope S3, spec 0045)

## Goal

The first section of the Account tab becomes a card showing your profile as others see it: username, visibility badge, follow counts and four tracking counts. The design is [spec 0045](../docs/specs/0045-own-profile-card/index.md); this plan adds the layout and the build details, and changes nothing in it. Done when AC-1 to AC-12 hold on the local stack, the iOS simulator and an Android emulator.

## Inspected code

- Database: `get_profile` in `supabase/schemas/05-functions.sql:1112` (answers `self` with all six counts, chosen or not), the owner, revoke and grant block at the end of that file, the named exceptions in `supabase/tests/140-security-sweep.test.sql:135`, latest migration `20261219120000_social_helpers_and_enums.sql`.
- Core: `src/format.ts` (`formatVoteCountCompact`, `VOTE_FORMAT`), `src/auth/messages.ts` (`ACCOUNT_COPY`, `VISIBILITY_COPY`), `src/api/v1/profile.ts`.
- Server: `app/api/v1/me/profile/route.ts`, `lib/auth/commands/username.ts` (`readProfileRow`), `app/api/v1/routes.test.ts`.
- App: `features/account/account.ts`, `account-screen.tsx`, `native/account-form-model.ts` and both forms, `features/titles/stat-strip.tsx`, `features/tracking/tracking.ts` (`useTrackingWrite`), `ui/skeleton.tsx`, `ui/theme/pill.ts`. `features/titles/native/episode-list.tsx:98` already hosts a full width React Native header in a native list with `matchContents={{ vertical: true }}`, and Compose's `RNHostView` takes the same option.

## Skills used

`develop`, `supabase`, `supabase-postgres-best-practices`, `tanstack-query`, `react-native-testing`, `vitest`.

## Layout (needs your approval, no screen has this yet)

```
Ready                                      Loading
+--------------------------------------+   +--------------------------------------+
| kris                       ( Public )|   | kris                       ( Public )|
| you@example.com                      |   | you@example.com                      |
| Followers 1   Following 12           |   | Followers ▒▒  Following ▒▒           |
| ------------------------------------ |   | ------------------------------------ |
|   12    |  1,234   |    8   |   3    |   |   ▒▒    |    ▒▒    |   ▒▒   |   ▒▒   |
| Movies  | Episodes |  Shows |  Games |   | Movies  | Episodes |  Shows |  Games |
|--------------------------------------|   |--------------------------------------|
| Sign out                             |   | Sign out                             |
+--------------------------------------+   +--------------------------------------+

Brand new account                          Failed, nothing cached
+--------------------------------------+   +--------------------------------------+
| kris               ( Not shared yet )|   | kris                       ( Public )|
| you@example.com                      |   | you@example.com                      |
| Followers 0   Following 0            |   | ------------------------------------ |
| ------------------------------------ |   | Couldn't load your counts            |
|    0    |    0     |    0   |   0    |   | ( Retry )                            |
| Movies  | Episodes |  Shows |  Games |   |--------------------------------------|
| Mark what you watch and play to fill |   | Sign out                             |
| this in                              |   +--------------------------------------+
|--------------------------------------|
| Sign out                             |
+--------------------------------------+
```

- It sits on the native section's own grey, with no second panel inside it.
- The badge is a neutral pill (no meaning colour). All text is white or the secondary grey.
- Hairlines separate the header from the strip and the cells from each other, as on the title page strip.
- A long username (up to 30 characters) wraps; at the accessibility text sizes the badge drops under it.
- No chevron and no press feedback.
- On Android the card is the top of the same Material card, with Sign out as its outlined button.

## Decisions and assumptions

1. Nothing load bearing is missing from the spec.
2. The follow counts read label first ("Followers 1"), so the spec's fixed labels stay correct for a count of 1. The spoken sentence uses the singular ("1 follower").
3. The empty line is its own readable text under the card's one accessible element, so the spoken sentence keeps the exact form in AC-9.
4. The shared cell pieces (`CELL`, `CellLabel`) move from `features/titles/stat-strip.tsx` to `ui/stat-cell.tsx`, since titles and people both draw them.
5. `profileSummaryKey` lives in `features/account/account.ts` and `useTrackingWrite` imports it, the same way it already imports the library keys.
6. Branch `feat/own-profile-card` off `main`. The spec 0044, spec 0045 and scope edits already in your working tree go in its first commit. Small conventional commits after that, each one building.
7. If `RNHostView` cannot size the card on a platform, that platform draws native rows, as the spec allows, and I tell you.
8. Not part of this approval: pushing the migration to production, opening or merging the PR, deploying the server, the version bump. Each is asked separately.

## Expected files

- Database: `supabase/schemas/05-functions.sql`, new `supabase/migrations/<timestamp>_my_profile.sql`, new `supabase/tests/260-my-profile.test.sql`, suites 010, 020 and 140 where they list functions, `packages/core/src/supabase/database.types.ts` (generated).
- Core: new `src/api/v1/people.ts`, `src/format.ts`, new copy and `profileCardSummary` beside `ACCOUNT_COPY`, and their tests.
- Server: new `app/api/v1/me/profile/summary/route.ts` with its test, a read command beside `lib/auth/commands/username.ts`, the route lists in the existing suites.
- App: `features/account/account.ts`, `account-screen.tsx`, a new card state hook beside it, `native/account-form-model.ts` and both forms, new `features/people/` (`profile-header.tsx`, `profile-stat-strip.tsx`, tests, `AGENTS.md`, `CLAUDE.md`), `ui/stat-cell.tsx`, `features/titles/stat-strip.tsx`, `features/tracking/tracking.ts`, and tests.
- Docs: `supabase/AGENTS.md`, `apps/server/app/AGENTS.md`, `apps/mobile/AGENTS.md` (the areas list), `features/account/AGENTS.md`, the scope boxes, the spec's status line and build plan ticks.

## Requirements

Build in the order of the spec's build plan: function and pgTAP, contract and route, the hosting spike then the card end to end, the states and freshness, docs and checks.

## Security considerations

- `my_profile()` takes no argument and reads the caller from `auth.uid()`, so no request can point it at anyone else. Only `authenticated` may execute it, and suite 140 names it by exact signature.
- The route is bearer only through `withV1`, takes the user from the token, and answers `private, no-store`. No service role key.
- No answer carries a time or date. Logs carry the event and an outcome class, never the token or a count.
- The summary query sits under `PRIVATE_QUERY_ROOT`, so sign out wipes it from memory and disk.

## Acceptance criteria

AC-1 to AC-12 in spec 0045.

## Automated checks

`pnpm exec supabase db reset` (wipes the local database only), `pnpm test:db`, `pnpm db:types:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.

## Manual test steps

On the local stack (`pnpm dev:docker`) with the app on the iOS simulator, then on Android:

1. Sign in with a seeded account that has a username. Open Account. Expect the card with its real counts, and Sign out right below it. (AC-1, AC-2)
2. Switch Public to Private. Expect the badge to change once the save succeeds, with no skeleton in the counts. (AC-3)
3. Mark a movie watched, return to Account. Expect Movies up by one. (AC-8)
4. Sign in with an account that has no username. Expect no card and the username section first. Claim a name. Expect the card. (AC-4)
5. With a new account, expect zeros, the empty line and "Not shared yet" before a choice. (AC-3, AC-5)
6. Make the summary route fail with nothing cached. Expect the error and Retry, no zeros, and a working Sign out. Restore it, tap Retry, expect the counts. (AC-6)
7. Turn on the largest text size and VoiceOver. Expect one sentence for the card, Retry as its own button, nothing clipped. (AC-9)
8. Sign out. Expect the signed out panel with no card. (AC-7)
