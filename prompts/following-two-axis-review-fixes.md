# Two axis review findings on S5 (spec 0046)

## Goal

Settle every finding of the two axis code review (Standards and Spec, 2026-12-24) of `feat/following-follow-requests`, on this branch, as an update to PR #150.

## Inspected code

- `apps/mobile/src/features/people/follows.ts:120-365` (`sendFollow`, `ROUTES`, `useFollowWrite`), `follow-cache.ts` (all), `follow-request-panel.tsx`, `follow-lists.tsx`, `people-list.tsx`, `profile-screen.tsx:230`, `waiting-follow.ts`, and their tests.
- `apps/mobile/src/features/account/account.ts:125-140` (`useSetVisibility`), `apps/mobile/src/lib/query-client.ts` (`clearPrivateQueries`), `apps/mobile/src/lib/api.ts`.
- `packages/core/src/people/follow.ts`, `packages/core/src/api/v1/people.ts`, `apps/server/lib/api/v1/follows.ts`.
- `apps/mobile/src/features/tracking/` (`AGENTS.md`, `haptics.ts`, `tracking.ts:171`), `packages/core/AGENTS.md`, spec 0046.

## Skills used

`mattpocock-skills:code-review` (the findings).

## Decisions

Spec findings:

1. **A follow never continues for another account.** `sendFollow` checks that its write is still in the mutation cache, which sign out empties, right after the 409 and again after the profile read. If it is gone the send stops: no sheet held, no profile read, no second follow, no message. The check is the hook's own `isCurrent`, moved out so both use it.
2. **Going public stops running profile reads.** `approveCachedRequests` becomes async and does what `settleProfiles` does: it cancels a running read of another person's cached profile before applying the approval, and starts a first read again (one extra lookup, only in that window). `useSetVisibility` waits for it.
3. **The badge falls for someone on a page not loaded yet.** After a confirmed approve or decline, `leaveLists` also lowers the `follow-requests` total when the person is on no loaded page and more pages remain. If every page is loaded, the total never counted them, so it stays. The other lists show no total and keep today's rule. Someone who asked after the list loaded is not counted either and cannot be told apart, so the total can read one low until the reload.

Standards findings:

4. **Haptics rule:** the code is right (spec 0046, Feedback). `tracking/AGENTS.md`, `tracking.ts` and `haptics.ts` name `useFollowWrite` beside `useTrackingWrite`.
5. **`FOLLOW_ERROR_TO_V1`** moves to `packages/core/src/api/v1/people.ts`, beside its schemas. `FollowError` and the messages stay in `people/follow.ts`, which then imports nothing from `api/`.
6. **`packages/core/AGENTS.md`** names `people/follow.ts` and the follow contracts.
7. **One guard:** `isOtherProfile` beside the `OtherProfile` type replaces the four access checks.
8. **One definition of Approve and Decline:** a new `follow-actions.ts` holds the action type, `REQUEST_ACTIONS` and the ask first, then write step. The panel and the lists both use it.
9. **One table per action:** `ROUTES`, `TOUCHED_LISTS`, `LEAVES` and `changeOf` become one `FOLLOW_ACTIONS` record in `follow-cache.ts` (route, lists touched, lists left, state change).

Not included: the two other nits the earlier review left on purpose (the waiting follow after an app link, and the badge refresh reading every loaded page).

Also seen, not included: `refreshAfterUnauthorized` (`apps/mobile/src/lib/supabase.ts:90`) retries any refused call with whatever token is current. If A's call gets a 401 after B signed in, it is sent again as B. This is older than this branch and touches every write in the app, so it deserves its own plan.

## Expected files

- Mobile: `follows.ts`, `follow-cache.ts`, `follow-actions.ts` (new), `follow-request-panel.tsx`, `follow-lists.tsx`, `people-list.tsx`, `profile-screen.tsx`, `account.ts`, `tracking.ts` and `haptics.ts` (comments only), tests `follow-button.test.tsx` and `follow-cache.test.ts`
- Core and server: `people/follow.ts`, `api/v1/people.ts`, their tests, `apps/server/lib/api/v1/follows.ts` (import)
- Docs: `packages/core/AGENTS.md`, the `tracking` and `people` `AGENTS.md`, spec 0046 (the Rows line, for decision 3), the review file in `docs/reviews/` (how these were settled)

## Requirements

- No change to the look, copy, API or database. No migration.
- Items 5 and 7 to 9 change no behavior: existing tests pass with only imports changed.
- Small conventional commits, each of which builds.

## Security considerations

Item 1 closes a write made with another user's token on a shared phone. Nothing new is stored, logged or sent.

## Acceptance criteria

- Sign out before the 409 arrives: one follow request in total, no profile read, no sheet, no message, even when the next user has chosen a visibility.
- Sign out during the profile read: no second follow.
- An older profile answer landing after going public does not bring `requested` back.
- Approving someone from an unloaded page lowers the badge by one even when the reload fails; with every page loaded and the person absent it does not move.

## Automated checks

New tests for each point above, seen failing first. Then `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.

## Manual test steps

1. `pnpm dev:docker` and `pnpm dev`, signed in as a user with a waiting request. Open that person's profile and approve: the panel goes, the badge falls.
2. Decline another from the list: it asks first, then the row goes and the badge falls.
3. As a private user with a waiting request, open that person, then switch to Public in Account and go back: no request panel.
4. As a user who never chose a visibility, tap Follow: the sheet opens, and choosing sends the follow once.

## Asked separately

Pushing to PR #150, the merge and the version bump.
