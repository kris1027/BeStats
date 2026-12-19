# Findings from the S2 review (spec 0043)

## Goal

Settle every finding in [the review](../docs/reviews/2026-12-19-feat-visibility-choice-legal-update.md) on this branch, before its pull request: four minor findings and two nits.

## Inspected code

- `apps/mobile/src/features/account/visibility-sheet-gate.tsx`: `onSheetClosed` sends the dismissal whenever the first segment leaves `visibility-choice` and no choice settled the sheet. An app link (`+native-intent.tsx` lets title paths and `/reset-password/app` through) that lands while the sheet is up also leaves the sheet, so it is saved as Not now, for good.
- Commit `86f17cfa`: the native stack here has no `beforeRemove` to read (the unmount approach failed on the development double mount), so the gesture itself can't be seen. What can be seen is where the route lands.
- `apps/mobile/src/features/account/visibility-choice-screen.tsx:72`: a fallback error written as a literal string.
- `packages/core/src/legal/operator.ts:73` and `docs/store-privacy-labels.md:5`: both dated 2026-12-18.
- `AGENTS.md:81`, `supabase/AGENTS.md:13` and `:18`, `apps/mobile/src/features/account/AGENTS.md`, `apps/mobile/src/features/auth/AGENTS.md`.
- Spec 0043 `index.md`: AC-4, AC-5, AC-7, AC-8, AC-10, AC-11, the route table, the design line on the sheet height, and the open /sync item.

## Skills used

`check` (the review), `react-native-testing` for the gate test.

## Decisions and assumptions

1. **Dismissal: count a close only when it lands back where the sheet opened.** The gate notes the pathname when it pushes the sheet. When the route leaves the sheet, it sends the dismissal only if the pathname is that same one again (Not now, a swipe, a tap outside and Android back all pop back to it). An app link lands somewhere else, so nothing is sent; the session hold keeps the sheet away for the rest of this session, and it asks again on the next launch. If a link pushes on top of a sheet that stays in the stack, coming back to the sheet counts as it being up again, and closing it then works as usual. The one case left: a link to the exact page the sheet opened over. The JSDoc says so.
2. **Legal date: today, 2026-12-19,** in both places, as this branch's last code commit. If the merge slips past today, move it again (verify.md keeps that step).
3. **Spec drift: change the spec, not the code.** The reason on the wire is `username_required` (`AUTH_OUTCOME.usernameRequired`), like `username_taken`. AC-7 records the announcement, since `@expo/ui` has no focus API. The sheet height is `[0.75, 1]`. AC-5 drops `beforeRemove` and describes the landing check from decision 1.
4. **Durable docs: surgical edits now**, in this PR: `AGENTS.md` section 8, `supabase/AGENTS.md` (the column and its update only grant), the account and auth feature `AGENTS.md` files (the switch, the sheet and its gate, the sign up step). The spec's /sync item is ticked.
5. **Fallback error:** use `AUTH_MESSAGES[AUTH_OUTCOME.unexpected]`, as `account-visibility.ts` does.
6. **`apps/mobile/snapshot-fallback.png`:** a stray screenshot from a verify run (402 by 874, made this morning). Delete it.
7. The review file gets a short "How each finding was settled" section, as the S1 review did.

## Expected files

- `apps/mobile/src/features/account/visibility-sheet-gate.tsx`
- `apps/mobile/src/features/account/visibility-sheet.test.tsx`
- `apps/mobile/src/features/account/visibility-choice-screen.tsx`
- `packages/core/src/legal/operator.ts`, `docs/store-privacy-labels.md`
- `AGENTS.md`, `supabase/AGENTS.md`, `apps/mobile/src/features/account/AGENTS.md`, `apps/mobile/src/features/auth/AGENTS.md`
- `docs/specs/0043-visibility-choice-legal-update/index.md` and `verify.md`
- `docs/reviews/2026-12-19-feat-visibility-choice-legal-update.md`

## Requirements

- Not now, a swipe, a tap outside and Android back still send exactly one dismissal.
- A close that lands on another pathname sends none, and the sheet does not reopen in this session.
- A confirmed choice and a sign out still send none.

## Security considerations

None new. No route, column, grant or token handling changes. Sending fewer dismissals can only leave the profile unchosen, which is private.

## Acceptance criteria

- A new gate test: the sheet is up, the route moves to a title page instead of back, and no `visibility-prompt` request goes out. The existing Not now, choice and sign out tests still pass.
- No `usernameRequired` left as a wire value in the spec or verify.md.
- `LEGAL_LAST_UPDATED` and the store labels line both read 2026-12-19, and `boundary.test.ts` passes.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`. No `pnpm build` or `pnpm test:db`: no server code, route or database change, only a core constant.

## Manual test steps

1. On the iOS simulator with an account that has a username and no choice: swipe the sheet down. You should see one `PUT /me/profile/visibility-prompt`.
2. Reset the flag, relaunch, and while the sheet is up open `bestats://movies/550` (`xcrun simctl openurl booted bestats://movies/550`). The movie opens, no dismissal is sent, and the sheet does not come back until the next launch.
3. Open `/privacy` and `/terms` locally: both read Last updated 19 December 2026.
