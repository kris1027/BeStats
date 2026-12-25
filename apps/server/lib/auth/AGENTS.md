# lib/auth

The server half of authentication for `/api/v1`, the only signed in surface since spec 0038 (the web forms, `/account`, `/auth/callback`, the cookie session and `proxy.ts` are gone). Governed by spec [0005](../../../../docs/specs/0005-authentication/index.md) and spec 0035.

## Files

The pure auth rules (`private-paths.ts`, `next-path.ts`, `action-state.ts`, `identity.ts`, `messages.ts`, `schemas.ts`, `username.ts`, `auth-error.ts`) live in `packages/core/src/auth/` and are imported as `@bestats/core/auth/<file>`; the mobile app runs them too.

- `supabase-error.ts`: `classifyAuthError()`, `classifyProfileWriteError()`, `classifyVisibilityWriteError()` (`BS007` is `username_required`), `classifyAccountDeleteError()` and `classifyLookupError()` (`BS009` is the lookup cap), the only code that touches a raw Supabase error. `classifyAuthError()` passes the error's code, status, weak password `reasons` and the missing session flag to core's `classifyAuthFailure()` (`@bestats/core/auth/auth-error`), the rule the app runs too. Matching is on `code`, never message text; the weekly username lock raises its own SQLSTATE, `BS002`, for that reason.
- `log.ts`: `logAuthEvent()`, the only way an auth path writes to the log.
- `commands/account.ts`: `deleteOwnAccountCommand`, behind `POST /api/v1/me/account/delete`; it calls `delete_own_account()` with no argument and returns the outcome class of a refusal for the caller to log.
- `commands/username.ts`: `readProfileRow`, `claimUsernameCommand` and `changeUsernameCommand`, behind `GET`/`PUT /api/v1/me/profile` (spec 0035). Like the tracking commands, they take `{ userId, getClient }` and never read cookies or the session. The username rule must match the `profiles` checks in `supabase/schemas/02-tables.sql`; the trigger `guard_username_change` owns the weekly lock and the timestamp.
- `commands/visibility.ts`: `setVisibilityCommand` (through `set_profile_visibility`, the only writer of `visibility`) and `dismissVisibilityPromptCommand` (updates `visibility_prompt_dismissed` on the caller's row; zero rows back means no username yet), behind `PUT /api/v1/me/profile/visibility` and `/visibility-prompt` (spec 0043). Same `{ userId, getClient }` shape; neither throws or logs.
- `commands/profile-summary.ts`: `readProfileSummary`, the caller's six counts from `my_profile()`, behind `GET /api/v1/me/profile/summary` (spec 0045). A separate route from `GET /api/v1/me/profile`, so a failed count never takes the username field or Sign out with it. It answers 404 with no profile row, and logs an outcome class only, never a count.
- `commands/follows.ts`: follow, unfollow, approve, decline, remove, block and unblock, each through its own database function, behind the `/api/v1/me/following`, `follow-requests`, `followers` and `blocked` routes (specs 0046 and 0047). `classifyFollowError()` in `supabase-error.ts` sorts their refusals.
- `commands/find-profile.ts`: `findProfile`, one exact username through `find_profile()`, behind `GET /api/v1/profiles/{username}` (spec 0044). No row is one answer for every hidden or missing person, and the row is parsed with core's schema, so a missing count is a failure and never a zero.
- The three `/api/v1/me/profile` write routes answer a refusal through `v1AuthFail` (`lib/api/v1/auth-fail.ts`): the core error table's code, the outcome as `reason` and core's `AUTH_MESSAGES` text.

## Rules

- `/api/v1/me/*` has no cookie: `withV1` finds the user through `verifyBearer()` in `lib/supabase/bearer.ts`, which verifies the token with `getClaims(jwt)`, accepts only the `authenticated` role (so the publishable key used as a token fails) and takes the user ID from `sub`. Its client uses the publishable key with the caller's token, never an elevated key. The boundary is that check plus Row Level Security (`AGENTS.md` section 11).
- No module may bring the cookie session back: `security-boundary.test.ts` fails on an `@supabase/ssr` import.
- Auth redirect URLs and providers are set per environment in `supabase/config.toml` and reach production through `supabase config push` ([docs/deploy.md](../../../../docs/deploy.md)). Sign in, sign up and password reset run in the mobile app against Supabase Auth directly.
- Logs carry an event and an outcome class only: no address, password, token, cookie or link.

_Drafted by /sync from the introducing change, worth a quick human pass._
