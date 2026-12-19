# 0043. Visibility choice and legal update

**Date**: 2026-12-18
**Status**: In Progress

Scope feature: [S2. Visibility choice and legal update](../../scope/social.md) · GA tier

## Summary

Every BeStats user now chooses whether their profile is Public or Private. New users pick it in the sign up form, where Public is picked in advance. People who joined earlier see a one time sheet. Everyone can change it later in Account. In the same PR, the Privacy Policy, the Terms and the store privacy answers describe the whole Social model (profiles, follows, requests, blocks), so the legal text is ready before S3 to S6 show anyone's data. The only schema change is one boolean column (true or false), which remembers that someone tapped Not now on the sheet.

## Requirements

**User stories**:
- As a new user, I want to see and set who can see my profile while I sign up, so that nothing is shown that I did not agree to.
- As someone who joined before Social, I want to be asked once and not nagged, so that I can choose when I care.
- As any user, I want to switch Public or Private any time and see clearly when a save fails.
- As the owner of BeStats, I want the policy, terms and store answers to match what the app does before any user's data reaches another user.

**Acceptance criteria**:

Sign up:
- **AC-1**: The sign up form has a Profile visibility section below the password, with Public and Private on the platform's segmented control. Public is picked when the form opens, and the section footer says in plain words what each choice shows and that Account can change it any time. The form cannot be submitted without the section: it is always present and always holds a value.
- **AC-2**: Create account runs, in order: the username check, `supabase.auth.signUp`, `PUT /api/v1/me/profile` (claim the name), then `PUT /api/v1/me/profile/visibility` with the chosen value. The profile query reloads only after the last step. A refused or failed visibility save (network or server alike, no retry) never undoes the account: it stays private and unchosen, and Account opens with the notice `ACCOUNT_NOTICE.visibilityNotSaved` above the Profile visibility section, shown only while the choice is unmade. When the name claim failed, the visibility save is skipped (the database refuses it without a username, `BS007`), today's notice rules apply, and the account follows AC-3 once a name is claimed. While sign up runs, and for the rest of that session after a failed visibility save, the sheet gate stays shut.

One time prompt:
- **AC-3**: When a signed in user has a username, has not chosen (`visibilityChosen` false) and has not dismissed the prompt (`visibilityPromptDismissed` false), the app opens the visibility sheet once, when all of these hold: the profile was read fresh from the server in this session (never only the persisted copy), the launch animation has finished, the current route is inside `(tabs)` (so no sign in, sign up, password or other modal is up), and sign up is not running. The gate checks again whenever the route changes, so the sheet appears after a modal closes. It never opens for a signed out user, while the profile read is loading or failed, or for a user without a username.
- **AC-4**: The sheet explains what Public and Private show, says "We updated our Privacy Policy and Terms for profiles" with both links (opened in the browser as About does), and offers three actions: **Make my profile public** and **Keep it private**, drawn as two equal buttons, and **Not now** as a plain text button. Public and Private save through `PUT /api/v1/me/profile/visibility` and close the sheet only after the server confirms; the profile then reloads. While a save runs, all three are disabled. A failure keeps the sheet open with the error under the buttons and the buttons usable again; a 409 `username_required` shows "Choose a username first."; a 401 signs out through `apiRequest` and the sheet closes without a dismiss.
- **AC-5**: Not now, a swipe down, Android back and a tap outside all send `PUT /api/v1/me/profile/visibility-prompt` and close the sheet; closing after a Public or Private save never sends it (a "settled by a choice" flag tells them apart). This native stack has no `beforeRemove` to read, so the root layout's gate watches the route leave the sheet, and counts only a close that lands back on the page the sheet opened over: an app link that moves the route elsewhere while the sheet is up sends nothing, and the sheet asks again on the next launch. After a confirmed dismiss the profile reloads, and the sheet never opens again for that account, on any device. If that write fails, the sheet still closes, a toast says the choice will be asked again, and the sheet does not reopen in the same app session. The "shown this session" flag is keyed by user ID and cleared on sign out; signing out while the sheet is open closes it with no dismiss.
- **AC-6**: Until the user chooses, the profile stays private and unchosen in the database (spec 0042, AC-1): nobody else can find it, and the user cannot follow (spec 0042, AC-11).

Account:
- **AC-7**: Account shows a Profile visibility section once a username exists; with no username it is hidden, and loading and a failed read keep today's Account states. When chosen: the segmented Public | Private control with the current value. When not chosen: the line "Not chosen yet. Nobody can find your profile." and the same two equal buttons as the sheet, both disabled with a busy label while the first save runs, errors under the buttons; after that save the segmented control replaces them and the screen reader announces the new state (`@expo/ui` has no focus API, so focus cannot be moved to the control). Its footer says what each choice shows and that going private keeps current followers while going public approves waiting requests.
- **AC-8**: Changing the segment saves at once through `PUT /api/v1/me/profile/visibility`. While the save runs the control is disabled. On success the profile reloads and the value comes from the server. On failure the control returns to the server's value and the error is added under the footer's explanation, never replacing it (409 `username_required` reads "Choose a username first."). The screen never shows a value the server did not confirm.

Server:
- **AC-9**: `GET /api/v1/me/profile` adds `visibility` (`public` or `private`), `visibilityChosen` (boolean) and `visibilityPromptDismissed` (boolean). For a caller with no profile row these are `private`, `false` and `false`. No timestamp is added.
- **AC-10**: `PUT /api/v1/me/profile/visibility` takes `{ visibility: "public" | "private" }`, calls `set_profile_visibility` with the caller's token, and answers `{ ok: true, visibility }`. No username yet (`BS007`) answers 409 `conflict` with reason `username_required` (`AUTH_OUTCOME.usernameRequired`). A bad body answers 400. No session answers 401. Saving the same value again succeeds and changes nothing.
- **AC-11**: `PUT /api/v1/me/profile/visibility-prompt` takes an empty body, sets `visibility_prompt_dismissed = true` on the caller's own row through the column grant (`update ... returning user_id`, since RLS turns a missing row into 0 rows with no error), and answers `{ ok: true }`. It is idempotent. Zero rows returned answers 409 `conflict` with reason `username_required`.

Database:
- **AC-12**: `profiles.visibility_prompt_dismissed boolean not null default false` exists. `authenticated` may update that column on its own row (RLS) and nothing else new; it still cannot write `visibility` or `visibility_chosen_at` (spec 0042, AC-2). No function exposes the new column to another user.

Legal:
- **AC-13**: `/privacy` says what a profile shows to others (username, follower and following counts, and, when allowed, counts, personal ratings and library pages; never a time or watch date), who sees it (signed in users in the app; public: anyone signed in; private: approved followers; everyone else: username and follow counts only), that exact username lookup is the only way to find someone, that follows, follow requests and blocks are stored and who sees them, that a new profile has Public picked in advance and how to change it, the legal basis (contract, GDPR Art. 6(1)(b)), and that account deletion removes follows and blocks too. "Your username is shown only to you" is gone.
- **AC-14**: `/terms` replaces "Your ratings and lists are private. BeStats publishes nothing you enter." with how profiles work, adds username rules (no impersonation, no offensive or unlawful names), says the operator may reset a username that breaks them, and says how to report a username by email to the contact address and within what time it is handled.
- **AC-15**: `docs/store-privacy-labels.md` adds the follow graph and blocks to the data it lists, records the answers for App Store Connect and Play Data safety for data other users can see, and is recorded against the new `LEGAL_LAST_UPDATED`. `LEGAL_LAST_UPDATED` changes to the day the PR merges, and `boundary.test.ts` stays green. All of it ships in the same PR as AC-1 to AC-12.
- **AC-16**: This spec records the GDPR Art. 25 check of the Public preselection and its result (rationale.md, Art. 25 assessment).

Shipped beyond AC-13 to AC-15, kept on purpose (code review, 2026-12-19): `/terms` also forbids harassing other users and following people in bulk, which backs the follow limit of `AGENTS.md` section 7; `/privacy` rewrites its security paragraph to say the database decides what another user may see, and its data copy rights now cover follows and blocks, both needed for AC-13 to stay true; `docs/store-privacy-labels.md` adds review notes for App Store guideline 1.2, the follow up S4 already names.

## Decision

**Chosen option**: Option 2: Public picked in the form, a one time sheet remembered in the database, and the full Social model in the legal text.

Sign up carries the choice inside its native form with Public picked in advance, existing accounts get one sheet whose Not now is stored in `profiles`, Account gets a segmented switch, two small `/api/v1` routes do the writes, and `/privacy`, `/terms` and the store answers describe all of Social in one update.

**Implementation skills**: `supabase-postgres-best-practices` (`supabase/agent-skills`, `.agents/skills/supabase-postgres-best-practices/`) · `supabase` (`supabase/agent-skills`, `.agents/skills/supabase/`) · `expo-router` (`expo/skills`, `.agents/skills/expo-router/`) · `tanstack-query` (`tanstack-skills/tanstack-skills`, `.agents/skills/tanstack-query/`) · `react-native-testing` (`callstack/react-native-testing-library`, `.agents/skills/react-native-testing/`) · `vitest` (`.agents/skills/vitest/`)

## Rationale

Reasoning, options and the Art. 25 assessment: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**:

One new column; everything else comes from spec 0042.

| Table | Column | Type | Rule |
|---|---|---|---|
| `profiles` | `visibility_prompt_dismissed` | `boolean` | not null, default `false`; `true` once the owner taps Not now or swipes the sheet away |

Grants: add `visibility_prompt_dismissed` to the column list of `grant update (...) on public.profiles to authenticated` only (not insert; a new row starts `false`). The existing owner update policy limits it to the caller's row. `guard_username_change` keeps the username and its clock on this update, since the name does not change. Update the `profiles` comment in `02-tables.sql` and the grant comment in `04-policies.sql`.

**State transitions**:

Per account: `unchosen, prompt pending` → (Public or Private) → `chosen` · `unchosen, prompt pending` → (Not now or swipe) → `unchosen, prompt dismissed` → (Public or Private in Account) → `chosen` · `chosen` ↔ (switch) `chosen`. Nothing returns to `unchosen`; the flag never goes back to false in the app.

**API surface**:

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/me/profile` | GET | none | `username`, `usernameChangeableAt`, `visibility`, `visibilityChosen`, `visibilityPromptDismissed` | bearer | 401, 500 |
| `/api/v1/me/profile/visibility` | PUT | `visibility: "public" \| "private"` (req) | `ok: true`, `visibility` | bearer | 400 invalid, 401, 409 `conflict` (`username_required`), 500 |
| `/api/v1/me/profile/visibility-prompt` | PUT | none | `ok: true` | bearer | 401, 409 `conflict` (`username_required`), 500 |

Contracts live in `packages/core/src/api/v1/profile.ts` (`v1ProfileSchema` gains three required fields, `v1VisibilityBodySchema`, `v1VisibilityWriteOkSchema`, `v1PromptDismissOkSchema`). Both new routes use `withV1` with `auth: "bearer"`, set no cache headers beyond what `withV1` sets for private answers, and take the user ID from the verified token. The commands sit beside the username ones in `apps/server/lib/auth/commands/` (`setVisibilityCommand`, `dismissVisibilityPromptCommand`) and map `BS007` and a missing row to `AUTH_OUTCOME.usernameRequired` (reason `username_required` on the wire). Add `usernameRequired` to core's `AUTH_OUTCOME` and `AUTH_MESSAGES` ("Choose a username first."), and a `VisibilityWriteError` type with its own `VISIBILITY_ERROR_TO_V1` map beside `PROFILE_ERROR_TO_V1` (`usernameRequired` → `conflict`, `unexpected` → `internal`).

**Screens and copy** (all words live in core's `auth/messages.ts` as `VISIBILITY_COPY`, shared by the three places; `/develop` may polish wording but not the facts):

| Key | Words |
|---|---|
| `sectionTitle` | Profile visibility |
| `publicLabel`, `privateLabel` | Public · Private |
| `publicHint` | Anyone signed in to BeStats who types your exact username can see your counts, ratings and library pages. |
| `privateHint` | Only people you approve see them. Everyone else sees just your username and follower counts. |
| `never` | Never a watch date or time. Change it any time in Account. |
| `switchRules` | Going private keeps your followers. Going public approves waiting requests. |
| `notChosen` | Not chosen yet. Nobody can find your profile. |
| `sheetTitle` | Choose who sees your profile |
| `sheetBody` | BeStats now has profiles. Yours stays hidden until you choose. |
| `policyLine` | We updated our Privacy Policy and Terms for profiles. |
| `makePublic`, `keepPrivate`, `notNow` | Make my profile public · Keep it private · Not now |
| `saving` | Saving |
| `dismissFailed` (toast) | Couldn't save that. We'll ask again next time. |
| `notSaved` (Account notice) | We couldn't save your profile choice. Choose it below. |

- Sign up footer: `publicHint` or `privateHint` for the picked value, then `never`. Account footer: both hints, `never`, `switchRules`. Sheet: `sheetBody`, both hints, `never`, `policyLine` with the `PRIVACY_LABEL` and `TERMS_LABEL` links (`packages/core/src/legal/operator.ts`).
- The sign up field is a new segmented kind in `NativeFormModel`: `id: "visibility"`, `label: sectionTitle` (the name screen readers speak), `options`, `value`, `onChange`, `hint`, and it follows the form's `locked`.
- The sheet is the route `visibility-choice` in the root stack, `presentation: "formSheet"` with `sheetAllowedDetents: [0.75, 1]`, its screen in `features/account/`. `+native-intent` already sends any path that is not an app link Home, so no link opens it; keep it out of `isAppLinkPath`.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Sign up form | Public picked when the form opens | the owner's decision (rationale.md, Art. 25 assessment) |
| Sign up form, sheet, Account | Words explaining Public and Private | new constants in core's `auth/messages.ts` (`VISIBILITY_COPY`), shared by all three |
| Sign up | the value sent | the form's segment state |
| Sheet gate | whether to open | `GET /me/profile`: `username` not null, `visibilityChosen` false, `visibilityPromptDismissed` false; plus an in memory "already shown this session" flag in the gate |
| Sheet | Privacy Policy and Terms links | core's `PRIVACY_LABEL`, `TERMS_LABEL` and the page URLs About already uses |
| Account section | current value | `GET /me/profile` `visibility`; chosen or not from `visibilityChosen` |
| `GET /me/profile` | `visibility` | `profiles.visibility` (own row, RLS) |
| `GET /me/profile` | `visibilityChosen` | `profiles.visibility_chosen_at is not null`; the time itself never leaves the server |
| `GET /me/profile` | `visibilityPromptDismissed` | `profiles.visibility_prompt_dismissed` |
| `PUT .../visibility` | the saved value | the request body, then `set_profile_visibility` |
| `PUT .../visibility-prompt` | the flag | constant `true` |
| `/privacy`, `/terms` | Last updated | `LEGAL_LAST_UPDATED` in `packages/core/src/legal/operator.ts` |
| `/terms` | report response time | new `USERNAME_REPORT_DAYS` in `operator.ts` (7 days, the operator's own commitment; same pattern as `COMPLAINT_RESPONSE_DAYS`) |

**Key invariants**:
- No profile becomes public without its owner tapping a control that says Public (the sign up form's Create account with Public showing, the sheet's button, or the Account switch). A failed or skipped save leaves it private.
- Only `set_profile_visibility` writes `visibility` and `visibility_chosen_at` (spec 0042, AC-2). The new column is the only new client writable column.
- The sheet shows at most once per account once its dismissal is saved, and at most once per signed in user per app session in any case.
- The gate decides only from a fresh server read, never from the persisted cache alone.
- The UI shows only a visibility the server confirmed (AGENTS.md section 11).
- No answer carries a time about visibility.

**Security model**:
- Every route is bearer only; the user ID comes from the verified token; the Supabase client is the caller's (`lib/supabase/bearer.ts`), never an elevated key.
- RLS limits the new column's update to the owner; the column grant stops any other new client write. pgTAP proves a second user cannot set another's flag, and that the visibility columns stay refused.
- Answers are private: `Cache-Control: private, no-store` through `withV1`, and the mobile queries sit under `PRIVATE_QUERY_ROOT`, wiped on sign out.
- Logs carry the route name and outcome only, never the token or username.
- Compliance scope: GDPR. The legal basis for showing a profile is contract (Art. 6(1)(b)); Art. 25 is assessed in rationale.md. The Privacy Policy and Terms change counts as a material change, announced in the sheet.

**Configuration required**: none. No new env var, secret or processor.

**Critical test scenarios**:
- Happy path: sign up with Public left picked creates the account, claims the name, saves Public, and `GET /me/profile` reads `public` and chosen, with no sheet. Verifies **AC-1**, **AC-2**, **AC-9**, **AC-10**.
- Sign up with the visibility save refused (mocked 500): the account exists, Account opens with the notice, the profile reads private and unchosen. Verifies **AC-2**, **AC-6**.
- Existing account: sheet opens once; Not now writes the flag; relaunch shows no sheet; Account shows "Not chosen yet". Verifies **AC-3**, **AC-5**, **AC-7**.
- Not now with the write failing: sheet closes, toast shows, sheet does not reopen this session, opens again next launch. Verifies **AC-5**.
- Account switch failing: control returns to the server's value with the error in the footer. Verifies **AC-8**.
- Auth: a request without a token gets 401; user B cannot set user A's flag through a direct PostgREST update; `authenticated` still cannot update `visibility`. Verifies **AC-10**, **AC-11**, **AC-12**.
- Legal: the page tests find the new sections and no "shown only to you"; `boundary.test.ts` passes with the new date. Verifies **AC-13**, **AC-14**, **AC-15**.

## Build plan

**Release order (hard)**: `supabase db push --remote` first, then the server deploy, then any app build or update. The server reads the new column, so a server ahead of the database answers 500 on `GET /me/profile` for every app; the app's strict schema needs the server's new fields. `LEGAL_LAST_UPDATED` is set in the branch's last commit to the planned merge day and set again if the merge slips.

Ordered for Tracer Bullet: the first slice goes end to end (database, server, core contract, one mobile screen) on the Account switch, the smallest path that proves the write; the sign up step and the sheet then thicken it; the legal text closes the PR, since it must merge together with the screens. The new `GET` fields are required in the app's strict schema, so the server deploys before any app build that reads them (`docs/deploy.md` section 12, step 9); older apps ignore the new keys.

1. Migration (written by hand from `supabase/schemas/`, `</dev/null` on `supabase migration new`): add `visibility_prompt_dismissed`, extend the update column grant, update both comments; `pnpm db:types`. pgTAP: extend `170-profiles-username` (column privileges: update allowed on the new column, insert not, visibility columns still refused) and `210-profile-visibility` (default false, owner can set it, another user cannot, an update with no row returns nothing, `get_profile` does not return it), and check `140-security-sweep` still passes. Satisfies **AC-12**.
2. Core contracts: the three new `v1ProfileSchema` fields, the visibility body and answers, `usernameRequired` in `AUTH_OUTCOME` and `AUTH_MESSAGES`, `VISIBILITY_COPY`. Satisfies **AC-9**, **AC-10**, **AC-11**.
3. Server: `readProfileRow` reads the two new values; `GET /me/profile` returns them; `setVisibilityCommand` and `dismissVisibilityPromptCommand`; the two `PUT` routes with `withV1`; `VISIBILITY_ERROR_TO_V1`; route tests including 401, 400, 409 (no row, `BS007`) and the idempotent repeat; add both to `routes.test.ts` and the cross user check. Satisfies **AC-9**, **AC-10**, **AC-11**.
4. Mobile, Account (the tracer): `useSetVisibility` in `features/account/account.ts`; the Profile visibility section in `AccountFormModel` and both native account forms (Segments when chosen, two buttons when not), disabled while saving, footer error on failure; tests. Satisfies **AC-7**, **AC-8**.
5. Mobile, sign up: a segmented field kind in `NativeFormModel` and `native-form` (iOS and Android) defaulting to Public; the fourth step in `sign-up-screen.tsx` with the profile reload moved after it; `ACCOUNT_NOTICE.visibilityNotSaved` and the Account notice condition per key; the "sign up running" and "failed save this session" signals the gate reads; tests for success, refused save, claim failure and no sheet over the notice. Satisfies **AC-1**, **AC-2**, **AC-6**.
6. Mobile, sheet: a `visibility-choice` route presented as a form sheet from the root stack, its screen in `features/account/`, a gate in the root layout that opens it by AC-3 (fresh read, launch done, route in `(tabs)`, sign up idle, the per user session flag cleared on sign out), the dismiss handling in the gate (a close back to the page the sheet opened over), the policy links, the toast on a failed dismiss, the profile reload after each write; tests for each AC-3 to AC-5 case, including a modal open, a sign out with the sheet up and a persisted profile with no fresh read. Satisfies **AC-3**, **AC-4**, **AC-5**, **AC-6**.
7. Legal: rewrite the affected parts of `/privacy` and `/terms` (sections listed in AC-13 and AC-14), add `USERNAME_REPORT_DAYS`, set `LEGAL_LAST_UPDATED`, update `docs/store-privacy-labels.md` (rationale.md, Store answers), update both page tests. Satisfies **AC-13**, **AC-14**, **AC-15**, **AC-16**.
8. Checks and release: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:db` (after `supabase db reset`), `pnpm build`; the simulator run of AC-1 to AC-8 on iOS and Android; then, once approved, `supabase db push --remote` before merging, deploy the server, and update both store consoles by hand. Satisfies **AC-1** to **AC-16**.

## Consequences

**Positive**:
- Every account gets a real, recorded choice before S3 to S6 show anything, and the database still decides who sees what.
- One legal update covers all of Social, so S3 to S6 need no new policy date unless they add something the text does not say.
- The sheet asks once and never nags.

**Negative / tradeoffs**:
- Public picked in advance is the weak spot an Art. 25 review would flag; the owner accepted it with the mitigations in rationale.md.
- The legal text describes follows, requests and blocks before the app has screens for them; until S5 and S6 ship, the policy is ahead of the app.
- One more column on `profiles`, which `AGENTS.md` section 8 says holds only the username and visibility; that line needs updating.
- A user whose name claim failed at sign up gets the sheet later, even though the form already showed them the choice.
- The new `GET` fields and column force a strict release order: database, server, then app.
- Contract (Art. 6(1)(b)) is arguable for an optional social feature; a reviewer may say showing ratings to others is not necessary for tracking. Together with Public picked first at sign up, this is the weakest point (rationale.md).
- A user who taps Not now stays unchosen and cannot follow; S5 needs its own way to ask them.
- A user with no username never sees the sheet, so never sees the policy notice in the app; accepted, since nothing of theirs can be shown until they claim a name and choose.
- A client can set its own dismiss flag back to false through the API; harmless, since it only brings the sheet back for that user.

**Neutral**:
- `NativeForm` gains a segmented field kind that other forms may reuse.
- Both store consoles are updated by hand after merge.

## Follow-up

- [x] /sync: `AGENTS.md` section 8 and `supabase/AGENTS.md` (the new column and its grant); `features/account/AGENTS.md` and `features/auth/AGENTS.md` (the switch, the sheet, the sign up step).
- [ ] S4: add a Report action on the profile page; App Store guideline 1.2 also asks for a filter of objectionable content, which today is only the reserved names check. Decide there whether usernames need a word list.
- [ ] S5: a way to ask unchosen users (who tapped Not now) before they can follow.
- [ ] Profile lookups still have no rate limit (spec 0042, Follow-up); S4 must add one before public profiles are reachable.
