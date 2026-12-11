# Plan: Social scope file

## Goal

Write the Social scope (S1 to S6) agreed in the grilling session of 2026-12-11 into a second scope file, `docs/scope/social.md`, and point the Deferred line in `docs/scope/scope.md` at it. Docs only: no code, schema, `AGENTS.md` or legal change in this pass.

## Inspected

- `docs/scope/scope.md`: the mobile first scope (M1 to M11, all done); line 146 lists "Public profiles and social features: ruled out by `AGENTS.md`" under Deferred, next to the mobile store release.
- `AGENTS.md` sections 1, 7, 8 and 11, and `supabase/AGENTS.md`: no public profiles, `profiles` holds only the username, only its owner sees it.
- `packages/core/src/legal/operator.ts`: `MINIMUM_AGE` is 16; no new processor is needed.
- The app tabs (`apps/mobile/src/app/(tabs)`): Home, Search, Library, Account.
- No code or test reads `docs/scope/`, so a second file breaks nothing.

## Skills used

`grilling` (the decisions), `scope` (plan mode, brownfield route, the scope template).

## Decisions (from the grilling session)

1. Social waits for the mobile store release, which stays in Deferred in `scope.md` and is named as S1's prerequisite.
2. v1 is public and private profiles (Instagram style), follow and follow requests, and blocking. No feed, no reviews, comments or likes.
3. Public by default: sign up asks Public (preselected) or Private (GDPR Art. 25); existing accounts stay private until a one time prompt; a switch in Account.
4. A profile shows the username (the public handle, weekly change limit kept), counts, personal ratings and library pages, never timestamps. A locked private profile shows username, follower and following counts and a private notice.
5. In app only, signed in only; exact username lookup through a People option in Search; your own profile and its lists at the top of Account.
6. One way follows; a request to a private profile waits for approval; silent decline; cancel; going private keeps followers; going public approves pending requests; remove a follower; lists visible to the owner only; about 100 requests a day capped by a trigger.
7. Block removes follows both ways, refuses new requests silently and hides the profile.
8. Tracking tables stay owner only; a `security definer` function returns the full or the limited projection; RLS and triggers on `follows` and `blocks`; account deletion cascades.
9. S1 rewrites `AGENTS.md` sections 1, 7, 8, 11 and `supabase/AGENTS.md`; S2 updates `/privacy`, `/terms`, the store labels and `LEGAL_LAST_UPDATED` before any user's data reaches another user.

## Assumptions

- The new file follows the existing scope's header: Tracer Bullet, Beta workflow, no per feature tier tag.
- Every S item is `needs a decision` (each carries a data model, a new screen or a legal text), so each starts with one `/architect` box.
- Feature numbers use the `S` prefix (S1 to S6), like `M` in `scope.md`.
- No References section (the scope skill's recommended level).

## Expected files

- New: `docs/scope/social.md` (header, At a glance table, feature sections, Deferred, Legend).
- Edited: `docs/scope/scope.md`, the Deferred line only, now "**Public profiles and social features**: planned in `docs/scope/social.md`, after the mobile store release."

## Requirements

- Each S item has a heading with status, a one or two line intent, one `Done when:` line and one checkbox (its `/architect` command).
- The Deferred section of `social.md` lists the feed, user text (reviews, comments, likes), push for follow requests, web profile pages, display names and avatars.
- `social.md` says plainly that `AGENTS.md` still forbids public profiles until S1 rewrites it.

## Security considerations

None in this pass (docs only). The scope records the security seeds the specs must keep: owner only tracking tables, a curated projection, database enforced approval and blocks, signed in only access, no timestamps.

## Acceptance criteria

- `docs/scope/social.md` exists with S1 to S6, all `planned`, in the order above.
- `docs/scope/scope.md` changes only on its Deferred line.
- No other file changes besides this plan.

## Automated checks

`pnpm lint` (Biome ignores Markdown, run to confirm nothing else changed). No typecheck, build or tests: no code changes.

## Manual test steps

1. Open `docs/scope/social.md` and check every decision above appears in an S item or in Deferred.
2. Open `docs/scope/scope.md` and check the Deferred line links to `social.md`.
3. Run `git status` and see only the two scope files and this plan.
