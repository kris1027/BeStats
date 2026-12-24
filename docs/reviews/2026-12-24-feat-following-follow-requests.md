# Review, feat/following-follow-requests, 2026-12-24

**Reviewed by**: Sonnet 5.6 (author on Claude Opus)
**Scope**: 69 files, branch vs main (merge base 539cfe7c)
**Verdict**: Approve with nits

## Summary
The change adds the follow button, the request panel, the Follow requests, Followers and Following lists, the Account tab badge and seven thin `/api/v1/me` routes over the functions of spec 0042, with no migration. It is careful and well tested: the caller comes from the token only, the server maps the database answers correctly, a decline never shows to its sender, and stale reads are cancelled before a confirmed write is applied. I found no blocker or major. The three minor points are edges of failure handling and screen reader feedback.

## Minor
### 🟡 A failed reload after a failed write takes the whole list away, `apps/mobile/src/features/people/people-list.tsx:72`
**Problem**: A failed write reloads its lists (`follows.ts`, `onError` calls `reload`). `failed` includes `query.isRefetchError`, so when that reload also fails, every row is replaced by "Couldn't load this list". This happens when the phone is online but the server cannot be reached or answers with an error. Offline is fine, since the reload only pauses.
**Why it matters**: AC-17 says a failed write leaves the screen on the last confirmed state. Here the toast offers Retry while the rows it was about vanish a moment later. The badge and the Account row still show the old count beside the error. A failed reload after a confirmed write does the same.
**Suggested fix**: Decide which rule wins. If AC-17 does, keep the cached rows on a failed background reload and show the error in the footer. If the current behavior is wanted, to match Library, say so in the spec. Add a test where both the write and the reload fail.

### 🟡 An old Retry can undo what the user did later, `apps/mobile/src/features/people/follows.ts:296`
**Problem**: A failure toast with Retry stays up for 10 seconds. A later successful write about the same person does not dismiss it, because only another toast with the same id replaces it.
**Why it matters**: Follow fails with a network error. The user taps Follow again and it works, then taps Following to unfollow. The old Retry is still on screen, and tapping it follows the person again and uses one of the 100 daily follows.
**Suggested fix**: When a new write starts for a person, dismiss that person's earlier failure toast, or make its Retry do nothing once a newer write exists.

### 🟡 Approve, Decline, Remove, Unfollow and Cancel say nothing to a screen reader on success, `apps/mobile/src/features/people/follow-request-panel.tsx:23` and `people-list.tsx:68`
**Problem**: Only `FollowButton` passes `onSettled`, so only its own writes are announced. The panel and the lists call `useFollowWrite()` with nothing. On success the row or panel simply goes away, with a haptic.
**Why it matters**: A VoiceOver or TalkBack user loses the focused control and hears no result (AC-20). Spec 0046 asks for the new state to be announced.
**Suggested fix**: Announce a short line after each confirmed action in these two places, with the words kept in core's `FOLLOW_COPY`.

## Nits
- ⚪ `apps/mobile/src/features/people/follow-cache.ts:200`, `approveCachedRequests` does not cancel profile reads that are still running, unlike `settleProfiles`. An older answer could bring the request panel back. A very small window.
- ⚪ `apps/mobile/src/features/people/follow-button.tsx:66`, the waiting follow is dropped only when a follow button gains focus. If an app link moves away while the sheet is up, and the user later chooses in Account and comes back to that page, the follow would be sent long after the tap. Not confirmed on a device.
- ⚪ `apps/mobile/src/features/people/follows.ts:81`, refreshing the badge refetches every loaded page of the requests list, since it is one infinite query. Fine at today's sizes.

## Strengths
- Who may do what stays in Postgres. The routes pass only the other person's ID, the lists take no owner, and rows are parsed so no position or status can leave the server.
- The cache update table is small, pure and tested. It spends a profile lookup only when access may have changed.
- Sign out is handled well: a write whose session ended changes nothing, says nothing and cannot be retried.
- The visibility sheet path cannot loop, sends at most once, and the gate no longer saves a dismissal for a sheet it did not open.
- The local database suite checks the access matrix, the silent decline, the daily cap and paging with real accounts.

## Test coverage
Good. Routes, error mapping, logs, cache updates, the button, the sheet path, lists, badge and Account rows are all covered. Not covered: an old Retry after a later successful write, a list whose reload fails after a failed write, and any announcement for row and panel actions.

Checks run on this branch: `pnpm typecheck` passed; `pnpm lint:ci` passed (772 files); `pnpm test` passed (core 1163 passed and 1 skipped, server 1278, mobile 1000, with a Jest warning about a worker that did not exit cleanly).

Not run: `pnpm build`, `pnpm api:local`, `pnpm test:db`, the simulator or a device, anything against production. So AC-19's local database proof and AC-20's screen reader and large text checks were read in code only, not confirmed by me.

Not covered: line by line reading of the new mobile test files and the core test files.

## How each finding was settled

- **A failed reload takes the list away**: fixed. AC-17 wins: rows already shown stay, with the failure and Retry under them. A pull that fails also says so in a toast. The error panel is only for a list with nobody to show.
- **An old Retry**: fixed. A new write about a person closes that person's earlier toast.
- **Silent actions**: fixed. Approve, Decline, Remove, Unfollow and Cancel are spoken once the server confirms them, with words from core. Spec 0046 named only the button's new state, so its Feedback line and Copy table now cover these too.
- **Nits**: the first, `approveCachedRequests` not cancelling running reads, was fixed after the two axis review below. The other two are left as they are.

## Two axis review (Standards and Spec), 2026-12-24

All settled on this branch (plan: `prompts/following-two-axis-review-fixes.md`).

- **A follow could go on as the next user** after a sign out during the 409 path: fixed, it stops before its next request.
- **Going public left older profile reads running**: fixed, they are stopped and first reads start again.
- **The badge stayed too high** for a request answered from a page of the list not loaded: fixed. Someone who asked after the list loaded cannot be told apart, so the count may read one low until the reload.
- **Haptics rule, core's guide**: brought up to date with `useFollowWrite` and the follow files.
- **`FOLLOW_ERROR_TO_V1`**: moved beside its schemas in `api/v1/people.ts`.
- **Repeated code**: one `isOtherProfile` guard, one definition of Approve and Decline, one table for the five actions.
