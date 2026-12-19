# Review, feat/visibility-choice-legal-update (spec 0043), 2026-12-19

**Reviewed by**: Sonnet 5.5 (author on Claude, same family; reviewed in a fresh context)
**Scope**: 54 files, branch vs main (reviewed from bb28fc37, the spec 0043 work only)
**Verdict**: Approve with nits

## Summary
The change adds the visibility choice end to end: one boolean column with an update only grant, two bearer routes wrapped in `withV1` with a Zod strict body, the three new profile fields, a segmented field in sign up, an Account section, a one time form sheet with a gate, and the full Social legal text. The database stays the authority: the visibility columns are still writable only through `set_profile_visibility`, the new flag is update only, and pgTAP covers owner, stranger, no row and "no function returns it". No blockers or majors. The open items are small: the legal date, stale AGENTS lines, one dismissal edge case and a few small drifts from the spec wording.

## Minor
### 🟡 `LEGAL_LAST_UPDATED` is already a day behind, `packages/core/src/legal/operator.ts:73`
**Problem**: It is `2026-12-18`, and the store labels file repeats that date. The spec says it must be the day the PR merges, and verify.md leaves that step unticked.
**Why it matters**: `boundary.test.ts` only checks that the two dates match each other, so a merge on any other day passes while the policy shows a wrong "last updated" date, and users are told about a change on the wrong day.
**Suggested fix**: Move both dates in the last commit before merge, and again if the merge slips.

### 🟡 Dismissal is saved for any route change away from the sheet, `apps/mobile/src/features/account/visibility-sheet-gate.tsx:71`
**Problem**: `onSheetClosed` treats every close that no choice settled as Not now. An app link or other programmatic navigation that replaces the route while the sheet is up (not a user gesture) also sends `PUT visibility-prompt`.
**Why it matters**: The user may never have seen the question and it never returns on any device, since the flag is stored. This is rare, but it is permanent and silent.
**Suggested fix**: Either accept it and say so in the gate's JSDoc, or only count a close that came from a back or swipe gesture (for example, compare against the `beforeRemove` action type the spec describes in AC-5).

### 🟡 Durable docs not updated yet, `AGENTS.md:81`
**Problem**: Section 8 still says `profiles` holds the username and the visibility "and nothing else". `supabase/AGENTS.md` and the account and auth feature AGENTS files do not mention the new column, the switch, the sheet or the sign up step. The spec lists this as an open /sync follow-up.
**Why it matters**: The next agent will read a wrong rule, and the "profiles holds only..." line is cited by code comments.
**Suggested fix**: Run /sync in this PR, or note it in the PR body as done after merge.

### 🟡 Spec drift in three small places, various
**Problem**: (1) The 409 `reason` is `username_required` (the `AUTH_OUTCOME` value, `packages/core/src/auth/messages.ts`), while spec AC-10, AC-11 and verify.md say `usernameRequired`. (2) AC-7 asks for screen reader focus to move to the segmented control after the first choice; the code announces the new state instead (`account-visibility.ts`), which verify.md explains as an `@expo/ui` limit. (3) The sheet uses `sheetAllowedDetents: [0.75, 1]` (`apps/mobile/src/app/_layout.tsx`) where the spec says a medium height.
**Why it matters**: The behaviour is sound, but a reader checking the spec against the code finds three mismatches. The reason string matters most because it is part of the API contract.
**Suggested fix**: Update the spec wording to the shipped values (snake case reason, announcement, detents), since the code is consistent with the other reasons such as `username_taken`.

## Nits
- ⚪ `apps/mobile/src/features/account/visibility-choice-screen.tsx:72`, the fallback error text is a hard coded string; `AUTH_MESSAGES[AUTH_OUTCOME.unexpected]` is already used in `account-visibility.ts` for the same case.
- ⚪ `apps/mobile/snapshot-fallback.png`, an untracked stray screenshot; do not commit it (it is not ignored, so `git add -A` would pick it up).

## Strengths
- Security model is held at every layer: strict Zod body, user id from the verified token, caller's own RLS client, no new write path for `visibility`, `get_profile` and friends proven not to read the flag, and column privilege checks in 020, 170 and 210.
- `dismissVisibilityPromptCommand` correctly selects the updated row, so RLS turning a missing row into zero rows becomes `username_required` and not a false success.
- The gate is a pure function (`visibilitySheetDue`) with in memory signals keyed by user and cleared on sign out, and it reads only a fresh server profile, which avoids showing the sheet from a stale persisted copy.
- Confirmed server values only: the mutation stays pending until the profile reloads, failures fall back to the server value, and the sheet closes only after confirmation.
- Legal text, `USERNAME_REPORT_DAYS`, store answers and page tests changed together, and the migration matches the declarative schema.

## Test coverage
Good. Server: route tests for 400, 401, 409, the idempotent repeat and a throwing client, plus the local cross user suite against real RLS. Database: pgTAP for the column privileges, owner and stranger updates, no row and no function exposure. Core: profile contract and legal tests. Mobile: Account section (success, failure, announcements), sign up (success, refused save, claim failure), the form model on both platforms, the gate signals and the sheet (open conditions, Not now, failures, sign out). Not covered: the programmatic close edge case above, and the iOS and Android native renderings, which verify.md records as checked by hand.

## How each finding was settled

Plan: [prompts/visibility-choice-review-findings.md](../../prompts/visibility-choice-review-findings.md).

- **`LEGAL_LAST_UPDATED`**: moved to 2026-12-19 in `operator.ts` and `docs/store-privacy-labels.md`. verify.md keeps the step to move it again if the merge slips.
- **Dismissal on any route change**: fixed. The gate notes the page the sheet opened over and saves a dismissal only when the close lands back there, which every real close (Not now, swipe, tap outside, Android back) does. An app link that moves elsewhere sends nothing; the sheet asks again next launch. A new test in `visibility-sheet.test.tsx` covers it and fails on the old gate.
- **Durable docs**: `AGENTS.md` section 8, `supabase/AGENTS.md`, and the account and auth feature `AGENTS.md` files now describe the column, the switch, the sheet and its gate, and the sign up step. The spec's /sync item is ticked.
- **Spec drift**: the spec now matches the code: reason `username_required`, an announcement for AC-7, `sheetAllowedDetents: [0.75, 1]`, and AC-5 describes the landing check in place of `beforeRemove`.
- **Fallback error** (nit): uses `AUTH_MESSAGES[AUTH_OUTCOME.unexpected]`.
- **`snapshot-fallback.png`** (nit): deleted.
