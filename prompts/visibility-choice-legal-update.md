# Visibility choice and legal update (scope S2, spec 0043)

## Goal

Every user picks Public or Private for their profile: new users in the sign up form (Public picked in advance), existing users once in a sheet, and anyone any time in Account. In the same PR, `/privacy`, `/terms` and the store answers describe the whole Social model. The design is [spec 0043](../docs/specs/0043-visibility-choice-legal-update/index.md); this plan does not repeat or change it. Done when AC-1 to AC-16 hold on the local stack and the simulator.

## Inspected code

- Database: `profiles` in `supabase/schemas/02-tables.sql:135`, the column grant in `04-policies.sql:77`, `set_profile_visibility` in `05-functions.sql:1394` (raises `BS007` with no row), pgTAP `170-profiles-username` (plan 32) and `210-profile-visibility` (plan 61), latest migration `20261217124545_delete_account_lock_order.sql`.
- Core: `packages/core/src/api/v1/profile.ts` (`v1ProfileSchema`, `PROFILE_ERROR_TO_V1`), `src/auth/messages.ts` (`AUTH_OUTCOME`, `AUTH_MESSAGES`, `ACCOUNT_NOTICE`), `src/legal/operator.ts` (`LEGAL_LAST_UPDATED` 2026-12-03, `COMPLAINT_RESPONSE_DAYS`, the labels and paths).
- Server: `lib/auth/commands/username.ts` (`readProfileRow`, the claim and change commands), `app/api/v1/me/profile/route.ts` and `profile.test.ts`, `lib/api/v1/with-v1.ts`, `app/api/v1/routes.test.ts`, the privacy and terms pages with their tests, `lib/legal/boundary.test.ts`.
- App: `features/account/account.ts`, `account-screen.tsx`, `native/account-form-model.ts` and both native forms, `features/auth/sign-up-screen.tsx`, `ui/native/native-form-model.ts` and both `native-form` files, `ui/native/segments.tsx`, `app/_layout.tsx` and `LaunchGate`, `+native-intent.tsx`, `lib/api.ts`, `lib/query-client.ts`, `ui/toast.tsx`, `ui/open-link.ts`, `about-screen.tsx`.
- Docs: `docs/store-privacy-labels.md`, `docs/deploy.md` section 12.

## Skills used

`develop`, `supabase`, `supabase-postgres-best-practices`, `expo-router`, `tanstack-query`, `react-native-testing`, `vitest`.

## Decisions and assumptions

1. Everything load bearing comes from spec 0043; nothing was found missing.
2. Branch: S1 (PR #145) is still open and S2 needs its migration. You could build on a new branch `feat/visibility-choice-legal-update` cut from `feat/profile-visibility-follow-block`, so the PR is stacked on #145 and retargets `main` once #145 merges. The spec and scope edits already in your working tree go in its first commit.
3. Small conventional commits in build plan order, each one building.
4. `LEGAL_LAST_UPDATED` is set in the last commit to the planned merge day, and set again if the merge slips.
5. Not part of this approval: pushing the migration to production, deploying the server, opening the PR, the version bump, and updating both store consoles. Each is asked separately.

## Expected files

- Database: `supabase/schemas/02-tables.sql`, `04-policies.sql`, a new `supabase/migrations/<timestamp>_visibility_prompt_dismissed.sql`, tests 170 and 210, `packages/core/src/supabase/database.types.ts` (generated).
- Core: `src/api/v1/profile.ts`, `src/auth/messages.ts` (`usernameRequired`, `VISIBILITY_COPY`, `ACCOUNT_NOTICE.visibilityNotSaved`), `src/legal/operator.ts` (`USERNAME_REPORT_DAYS`, the date), and their tests.
- Server: `lib/auth/commands/username.ts` plus a new `visibility.ts` beside it, `app/api/v1/me/profile/route.ts`, new `app/api/v1/me/profile/visibility/route.ts` and `visibility-prompt/route.ts` with tests, `routes.test.ts`, `app/privacy/page.tsx`, `app/terms/page.tsx` and both page tests.
- App: `features/account/account.ts`, `account-screen.tsx`, both account forms and the model, a new `visibility-choice-screen.tsx` and its gate in `features/account/`, the route `src/app/visibility-choice.tsx`, `src/app/_layout.tsx`, `ui/native/native-form-model.ts` and both `native-form` files, `features/auth/sign-up-screen.tsx`, plus tests.
- Docs: `docs/store-privacy-labels.md`, the scope boxes in `docs/scope/social.md`, the spec's status line and build plan ticks.

## Requirements

Build in the order of the spec's build plan: migration, core contracts, server routes, Account switch end to end, sign up step, one time sheet, legal text, checks.

## Security considerations

- One new client writable column, owner only through RLS and a column grant; the visibility columns stay writable only through `set_profile_visibility`.
- Both new routes are bearer only through `withV1`, take the user ID from the token, use the caller's Supabase client, and answer `private, no-store`.
- No answer carries a time about visibility; logs carry no token or username.
- No profile turns public without a tap on a control that says Public; every failure leaves it private.

## Acceptance criteria

AC-1 to AC-16 in spec 0043.

## Automated checks

`pnpm exec supabase db reset`, `pnpm test:db`, `pnpm db:types:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. `db reset` wipes the local database only.

## Manual test steps

On the local stack (`pnpm dev:docker`) with the app on the iOS simulator, then Android:

1. Create an account with Public left picked. Expect Account with the segmented control on Public, and no sheet. (AC-1, AC-2)
2. Create another with Private picked. Expect Private. (AC-1, AC-2)
3. Use a seed user with a username and no choice. Relaunch. Expect the sheet once, after the launch animation. Tap Not now, relaunch, expect no sheet and "Not chosen yet" in Account. (AC-3, AC-5, AC-7)
4. Reset that flag in the database, relaunch, tap Make my profile public. Expect the sheet to close after the save and Account to show Public. (AC-4)
5. In Account, switch Public to Private and back. Stop the server and switch again. Expect the control to return to the saved value with the error under the footer. (AC-8)
6. Open `/privacy` and `/terms` on the local server and read the new sections. (AC-13, AC-14)
