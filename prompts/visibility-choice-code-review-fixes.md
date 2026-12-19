# Fixes from the S2 code review (spec 0043)

## Goal

Settle every finding of the two axis code review of this branch (standards and spec) before its pull request, then run /sync, commit and push. The owner asked for all of it in one go ("fix all the findings then run /sync and commit then push it all"), which waives the plan approval step.

## Decisions

1. **AC-8**: the Account segments draw only `section.value`, never `pending`, on iOS and Android; `pending` only disables the control and names the busy button. The AC-8 test now checks the selection while the save is still running (it fails on the old code).
2. **AC-2**: sign up's failed save notice moves out of the visibility section into its own section (iOS) or card (Android) right above it.
3. **`routes.test.ts`**: both PUT routes join it, each answer parsed with its core schema, plus 409, 400 and 401.
4. **Duplication**: `v1AuthFail` (`apps/server/lib/api/v1/auth-fail.ts`) answers every `/me/profile` refusal; `visibilityWriteError` in `account.ts` words a failed visibility write on Account and the sheet; core's `VISIBILITY_OPTIONS` and `visibilityOption` replace the Public or Private branches in sign up, the sheet and both Account forms.
5. **Copy**: "opens in the browser" lives once in `NATIVE_COPY.opensInBrowser`; the sheet's two links and All watch options use it, so the sheet now says "the browser" like the rest of the app.
6. **Docs**: the stale header of `packages/core/src/api/v1/profile.ts` and the `usernameRequired` wording are fixed; `lib/auth/AGENTS.md` lists the visibility command and classifier; root section 11 names the one client writable visibility column; the account `AGENTS.md` records the shared options, the notice placement and why the gate signals are a module store. New exports and the gate signals cite their `AGENTS.md` section.
7. **Named results**: `commands/visibility.ts` uses `SetVisibilityResult` and `DismissResult` instead of `Result<object>`.
8. **Legal extras** (the terms harassment line, the privacy security paragraph, the store review notes): kept and recorded in the spec, since removing them would weaken the legal text; the owner can still ask to drop them.
9. **AC-5, AC-7 and the sheet height**: no change. The earlier review fixes (`prompts/visibility-choice-review-findings.md`, decision 3) already settled them as spec edits, for reasons the spec states.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. No database change, so no `pnpm test:db`. No simulator run in this pass.
