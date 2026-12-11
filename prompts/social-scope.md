# Plan: Social scope file

## Goal

Write the Social scope (S1 to S6) agreed in the grilling session of 2026-12-11 into a second scope file, `docs/scope/social.md`, and point the Deferred line in `docs/scope/scope.md` at it. Docs only: no code, schema, `AGENTS.md` rule or legal change in this pass (the root `AGENTS.md` only gains a pointer to the new file).

## Inspected

- `docs/scope/scope.md`: the mobile first scope (M1 to M11, all done); its Deferred section lists "Public profiles and social features: ruled out by `AGENTS.md`".
- `AGENTS.md` sections 1, 7, 8 and 11, and `supabase/AGENTS.md`: no public profiles, `profiles` holds only the username, only its owner sees it.
- `packages/core/src/legal/operator.ts`: `MINIMUM_AGE` is 16; no new processor is needed.
- The app tabs (`apps/mobile/src/app/(tabs)`): Home, Search, Library, Account.
- `docs/scope/games.md` at `v0.0.105`: features holding private data carry `· GA`.
- No code or test reads `docs/scope/`, so a second file breaks nothing.

## Skills used

`grilling` (the decisions), `scope` (plan mode, brownfield route, the scope template).

## Decisions (from the grilling session)

The decisions live in one place, the "Decisions every slice keeps" section of `docs/scope/social.md`, so a change to one is a single edit. In short: v1 is public and private profiles, one way follows with requests, and blocking; no feed or user text; every S item's spec keeps those rules. S1 rewrites `AGENTS.md` sections 1, 7, 8, 11 and `supabase/AGENTS.md`; S2 updates `/privacy`, `/terms`, the store labels and `LEGAL_LAST_UPDATED` before any user's data reaches another user.

## Assumptions

- The new file follows the games scope's header: Tracer Bullet, Beta workflow, and a `· GA` tag on every feature that exposes one user's data to another or sets its rules (S1, S2, S4, S5, S6). S3 shows only your own data and stays Beta.
- Every S item is `needs a decision` (each carries a data model, a new screen or a legal text), so each starts with one `/architect` box.
- Feature numbers use the `S` prefix (S1 to S6), like `M` in `scope.md`.
- The daily follow request cap is 100 per user per day; S1's spec fixes the window.
- Your own profile card (S3) leaves ratings and library pages to the Library tab, which already shows them; the card shows the handle, counts and visibility.
- Sign up preselects Public; S2's legal review checks that choice against GDPR Art. 25 (data protection by default) before it ships.
- No References section (the scope skill's recommended level).

## Expected files

- New: `docs/scope/social.md` (header, Decisions every slice keeps, At a glance table, feature sections, Deferred, Legend).
- Edited: `docs/scope/scope.md`, the Deferred line only, now "**Public profiles and social features**: planned in [social.md](social.md) (S1 to S6)." Its Deferred "Mobile store release" item and the baseline's store release sentence go too, by your request of 2026-12-11, so Social has no prerequisite.
- Edited: `README.md`, `docs/deploy.md` (section 12 keeps only EAS values, deploy order and over the air fixes), `docs/store-privacy-labels.md`, specs 0033 and 0038, and the `STORE_LINKS` comment in `packages/core/src/store-links.ts`: every mention of the store release goes.
- Edited: `AGENTS.md`, two pointers only (the Context files list and section 13 name `social.md`). `/sync` adds nothing here, since the change has no source files.

## Requirements

- Each S item has a heading with status, a one or two line intent, one `Done when:` line and one checkbox (its `/architect` command).
- The Deferred section of `social.md` lists the feed, user text (reviews, comments, likes, with the App Store's user content rules), push for follow requests, web profile pages, display names and avatars, per section visibility, and prefix or fuzzy username search.
- `social.md` says plainly that `AGENTS.md` still forbids public profiles until S1 rewrites it.
- The Data access decision names the `security definer` function as a security sweep exception and keeps counts per request, as `supabase/AGENTS.md` and `AGENTS.md` section 8 already require.

## Security considerations

None in this pass (docs only). The scope records the security seeds the specs must keep: owner only tracking tables, a curated projection, database enforced approval, cap and blocks, signed in only access, no timestamps.

## Acceptance criteria

- `docs/scope/social.md` exists with S1 to S6, all `planned`, in the order above.
- `docs/scope/scope.md` changes only on its baseline sentence and Deferred lines.
- No doc plans a mobile store release any more.
- No other file changes besides this plan, the two pointers in `AGENTS.md` and the store release removals listed above.

## Automated checks

`pnpm typecheck` and `pnpm lint` (AGENTS.md section 13, for any change; Biome ignores Markdown, so both confirm nothing else changed). No build or tests: no code changes.

## Manual test steps

1. Open `docs/scope/social.md` and check every grilling decision appears in "Decisions every slice keeps", an S item or Deferred.
2. Open `docs/scope/scope.md` and check the Deferred line links to `social.md`.
3. Run `git diff main --stat` and see only the files listed above. Search the docs for `store release` and `TestFlight` and find no plan for one.
