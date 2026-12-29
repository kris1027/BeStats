# Review, feat/blocking, 2026-12-29

**Reviewed by**: Sonnet 5.6 (author on Claude Opus)
**Scope**: 62 files, branch vs main (merge base 50c73680), 5 of them with uncommitted changes
**Verdict**: Approve with nits

## Summary
The change adds `GET`, `PUT` and `DELETE /api/v1/me/blocked`, the "..." menu on a profile and on two follow lists, Unblock, the Blocked list, the Report email and the legal text, with no migration. The code is careful and well tested. The caller comes from the token only, a blocked person gets the same answers as for a missing account, and stale reads are cancelled before a confirmed block is written to the cache. I found no blocker or major. The two minor points are both in the legal text and should be settled before the merge.

## Minor
### 🟡 `LEGAL_LAST_UPDATED` is not the merge day, `packages/core/src/legal/operator.ts:73`
**Problem**: The date is 2026-12-25. Today is 2026-12-29 and the branch is not merged. AC-18 asks for the merge day. `docs/store-privacy-labels.md` names the same old date. `docs/specs/0047-blocking/verify.md` (uncommitted) already ticks "the date is the merge day", which is not true yet.
**Why it matters**: `/privacy` and `/terms` would show a date that is earlier than the day the new text went live.
**Suggested fix**: In the last commit, set both dates to the real merge day. Untick that line in `verify.md` until then. Decision 9 of the plan already expects this step.

### 🟡 `/privacy` gives no legal basis for messages and reports, `apps/server/app/privacy/page.tsx:99`
**Problem**: The change adds "Messages you send us" and a retention line. The section "Why we use it" (from line 158) lists a purpose and a legal basis for every other kind of data, but has nothing for messages or reports. The page also does not say who holds the mailbox. `CONTACT_EMAIL` is a Gmail address and Google is not named in `PROCESSORS`.
**Why it matters**: GDPR Art. 13 asks for the purpose, the legal basis and the recipients of personal data. The first gap is plain from the page. The second is a legal judgement that I could not confirm. The mailbox existed before this change.
**Suggested fix**: Add one line under "Why we use it" for answering messages and acting on reports (legitimate interest looks like the fit). Decide whether the mail provider must be named. If it must, follow the `PROCESSORS` rule in `AGENTS.md`. The spec fixes the current words, so update its Legal text table too.

## Nits
- ⚪ `packages/core/AGENTS.md:14`, the file list for `src/people/` does not mention `report.ts`, `BLOCK_COPY`, `BLOCK_QUESTIONS` or `personRowBadge`.
- ⚪ `apps/server/app/api/v1/blocks.local.ts`, "gives the blocked person a missing account's answers" does not compare unfollow, approve, decline or remove follower. I read those four database functions and they do not tell the two cases apart, so this is only a gap in the proof for AC-17.

## Strengths
- A confirmed block writes the blocked view into the cache under every cached name, cancels older reads first and drops the library. It costs no lookup, and a failed or unfinished lookup cannot overwrite it.
- The library check on the profile page waits while a write about the person runs. This closes a real race where the block's own 404 would have started a lookup.
- Block and unblock reuse the one follow write hook, so they get the same lock, session checks, Retry and toast rules with very little new code.
- A 404 on a block reads exactly like someone who is gone, in the list and on the page. Nothing hints that the other person blocked first.
- The routes are small. No owner ID is accepted, list rows are parsed down to ID and username, and no migration or grant changes.
- The mail link encodes every part, and a test proves that a name cannot add a field to it.

## Test coverage
Good. Routes, error mapping, logs, cache rules, both menus, the Android menu closing on a reused row, failures with Retry, a block that outlives its session, the Blocked list states, Report and the no mail dialog are all covered. The local suite covers both sides of a block.

Checks I ran on the working tree, uncommitted files included:
- `pnpm typecheck`: passed.
- `pnpm lint`: passed, 786 files, no fixes.
- `pnpm test`: passed. Core 71 files, 1177 tests passed and 1 skipped. Server 87 files, 1294 tests passed. Mobile 110 suites passed.

Not run: `pnpm build`, `pnpm api:local` (it writes accounts to the local database), `pnpm test:db` (the database does not change) and any device check. The Jest suites use stand ins for the SwiftUI menu, the Compose menu and the header toolbar, so the native menus, VoiceOver, TalkBack and the largest text size rest on the manual ticks in `verify.md`, which I could not confirm. The spec also asks to try Report on a real iPhone with Mail removed (AC-14). The plan leaves that to the owner and I found no record that it was done.
