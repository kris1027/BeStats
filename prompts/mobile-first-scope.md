# M1: Mobile first scope and docs cleanup

## Goal

Replace the web scope with the mobile first scope agreed in the 2026-12-01 grilling session, and delete the documentation history that only served the website.

## Inspected

`docs/scope/` (scope.md, games.md, acceptance.md), `prompts/` (103 plans), `docs/reviews/` (19), `docs/perf/`, root `AGENTS.md`, `README.md`, every file that names these paths (`grep`). No test or script reads them; `scripts/perf` writes to `docs/perf/raw/` and goes in M2.

## Skills used

`mattpocock-skills:grilling` (the decisions), `scope` (the scope format), `vercel-react-native-skills`, `react-native-best-practices` and Context7 Expo docs (the mobile audit behind M7 to M11).

## Decisions and assumptions

- One scope file, `docs/scope/scope.md`, features M1 to M11; the old feature list stays in git history.
- `prompts/` stays as the folder for new plans, starting empty (a `.gitkeep`).
- Specs stay for now; M5 deletes the ones no surviving code cites.
- Code comments that cite a deleted plan or `acceptance.md` are left as they are; most of that code goes in M2, and M5 sweeps what is left.
- The user waived the separate plan approval for M1 ("create new scope for it and go on").

## Files

- `docs/scope/scope.md` rewritten; `docs/scope/games.md` and `docs/scope/acceptance.md` deleted.
- `prompts/*`, `docs/reviews/*`, `docs/perf/*` deleted; `prompts/.gitkeep` and this plan added.
- `AGENTS.md`: the links to the deleted scope files point at the new scope.
- `README.md`: the development status paragraph describes the new scope.

## Requirements and acceptance criteria

- `docs/scope/` holds only `scope.md`.
- `prompts/`, `docs/reviews/`, `docs/perf/` hold no old files.
- No `AGENTS.md` or README link points to a deleted file.

## Security considerations

Docs only; no code, config or data changes.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (docs only, so a sanity pass), and a link check with `grep`.

Results on 2026-12-01, after the review fixes:

- `pnpm typecheck`: passed.
- `pnpm lint`: passed (974 files, 8 infos, no errors).
- `pnpm test`: passed (core 954 passed and 1 skipped; mobile 72 suites; web 3474 tests in 202 files).
- Link check: every relative link in the 14 `AGENTS.md` files, `README.md`, `docs/deploy.md` and `docs/scope/scope.md` resolves (0 broken). No spec links a deleted scope file. Code comments that cite deleted plans stay for M2 and M5, as decided above.

## Manual test

1. Open `docs/scope/scope.md` and read the At a glance table: M1 to M11.
2. Open the root `AGENTS.md` and follow the scope link in Context files and in section 13.
3. `ls prompts docs` shows only this plan, `.gitkeep`, and no `reviews` or `perf` folders.
