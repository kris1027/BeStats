# App version 0.0.100, bumped on every merge

## Goal

Give BeStats one product version, `0.0.100`, used in every place a version lives, raise its patch on every merge to `main`, tag and release each version on GitHub, and write the rule into AGENTS.md so every later PR follows it.

## Inspected code

- Versions today: root, `apps/web`, `packages/core` `package.json` are `0.1.0`; `apps/mobile/package.json` is `1.0.0`; `apps/mobile/app.json` `expo.version` is `1.1.0` (the one the app reports). No git tags, no GitHub Releases, no CHANGELOG. 119 merged PRs on `main`.
- `packages/core/src/api/v1/version.ts`: `MIN_APP_VERSION = "1.0.0"`; `checkAppVersion` answers 426 below it. Tests use `0.9.0`, `0.9.9` and `0.1.0` as "too old" (`version.test.ts`, `apps/web/lib/api/v1/with-v1.test.ts`, `apps/web/app/api/v1/routes.test.ts`).
- `apps/mobile/src/lib/api.ts` `appVersion()` reads `Constants.expoConfig.version`; it is sent as `X-BeStats-App-Version`, shown on the About screen, and is part of the query cache buster.
- `apps/mobile/app.json` `runtimeVersion.policy: "appVersion"`, pinned by `src/lib/native-intent.test.ts:142` and described in `apps/mobile/AGENTS.md` (EAS section). `eas.json` keeps build numbers remote (`appVersionSource: remote`).
- No store build has ever been uploaded (feature 28 step 6b deferred), so going from 1.1.0 down to 0.0.100 conflicts with no store record.
- `.github/workflows/checks.yml`: one `checks` job (typecheck, lint, test, build) and a gated `database` job.

## Skills used

`mattpocock-skills:grilling` (the decisions below). No schema work, so no Supabase skill.

## Decisions (from the grilling session, 2026-11-29)

1. One version for the whole product, in five files: root, `apps/web`, `packages/core`, `apps/mobile` `package.json`, and `apps/mobile/app.json` `expo.version`.
2. This PR ships as `0.0.100`; no tag is backfilled on older commits.
3. Every merge to `main` raises the patch by one, docs and chores included. Minor or major only when the owner asks.
4. `MIN_APP_VERSION` drops to `0.0.100`. It moves only when an API change breaks older apps, never with the per-merge bump.
5. The OTA runtime policy becomes `fingerprint`, so a per-merge version bump does not cut installed builds off from `eas update`.
6. A workflow on every push to `main` creates tag `v<version>` and a GitHub Release with generated notes when that tag does not exist yet. It never commits.
7. Enforcement: a Vitest test that the five versions are equal, and a CI job that fails a PR whose version is not higher than the latest `v*` tag (no tag yet: pass).
8. `pnpm version:bump [patch|minor|major]` (default patch) writes the next version into all five files.
9. No web footer and no new `/api/v1/config` field; the mobile About screen already shows the version.
10. The rule is one line in root AGENTS.md "Code conventions". Historical specs and verify notes that quote `1.0.0` or `1.1.0` stay as they are.

## Expected files

- `package.json`, `apps/web/package.json`, `packages/core/package.json`, `apps/mobile/package.json`, `apps/mobile/app.json`: version `0.0.100`; `app.json` runtime policy `fingerprint`; root `version:bump` script.
- `packages/core/scripts/version.ts` (new, beside `tokens.ts` so its test can import it and reuse `semverSchema` and `compareSemver`): `bump [patch|minor|major]` and `check` (the PR's version against the highest `v*` tag), wired as `pnpm version:bump` and `pnpm version:check`.
- `packages/core/src/version.test.ts` (new): the five files hold one valid semver, paths resolved from `import.meta.url`.
- `packages/core/src/api/v1/version.ts`: `MIN_APP_VERSION = "0.0.100"`, JSDoc noting it is independent of the per-merge bump.
- `packages/core/src/api/v1/version.test.ts`, `apps/web/lib/api/v1/with-v1.test.ts`, `apps/web/app/api/v1/routes.test.ts`: "too old" cases move below `0.0.100` (e.g. `0.0.99`).
- `apps/mobile/src/lib/native-intent.test.ts`: expects `{ policy: "fingerprint" }`.
- `.github/workflows/checks.yml`: a `version` job on pull requests running `pnpm version:check` (tags fetched with `fetch-depth: 0`).
- `.github/workflows/release.yml` (new): on push to `main`, `permissions: contents: write`, create tag and release with `gh release create v<version> --generate-notes --target <sha>` if absent.
- `AGENTS.md` (Code conventions), `apps/mobile/AGENTS.md` (EAS line: fingerprint policy), `docs/deploy.md` section 12 step 10 (update reach now follows native fingerprint), `packages/core/AGENTS.md` (Product version).

## Requirements

- The five files always hold the same `major.minor.patch` (`semverSchema`).
- A PR to `main` fails CI unless its version is strictly higher than the latest released tag.
- After a merge, `v<version>` exists as a tag and a Release; a rerun of the workflow is a no-op.
- The app at `0.0.100` is served by the API (not 426); a version below it gets 426.

## Security considerations

- The release workflow gets `contents: write` only in its own file; `checks.yml` stays read-only. It uses the built-in `GITHUB_TOKEN`, no new secret.
- The workflow interpolates no PR title or branch name into shell (no injection from untrusted input); the version is read from `package.json` and validated against the semver regex before use.

## Rollout note

Production `/api/v1` still has `MIN_APP_VERSION = 1.0.0` until the web is deployed (Netlify, only when you ask). A phone build made at `0.0.100` before that deploy gets 426 from production. Your installed 1.1.0 dev build keeps working either way. Deploy the web before building the app at the new version.

## Acceptance criteria

- AC-1: All five files read `0.0.100`; the equality test passes and fails when one file differs.
- AC-2: `MIN_APP_VERSION` is `0.0.100`; `0.0.100` is ok, `0.0.99` is `upgrade_required`.
- AC-3: `app.json` uses the `fingerprint` runtime policy and its test agrees.
- AC-4: `pnpm version:bump` turns `0.0.100` into `0.0.101` in all five files; `minor` gives `0.1.0`, `major` `1.0.0`; a bad argument exits non zero and writes nothing.
- AC-5: The CI `version` job fails a PR whose root version is not strictly higher than the highest `v*` tag, and passes when no `v*` tag exists yet. Comparing with tags rather than `main`'s `package.json` lets this first PR pass (`main` holds `0.1.0`, numerically above `0.0.100`, from before versioning), and from `v0.0.100` on it is strict.
- AC-6: After merge, tag `v0.0.100` and its Release exist.
- AC-7: AGENTS.md carries the rule.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (core version tests, web v1 tests, mobile Jest), `pnpm build`. `pnpm test:db` not needed (no database change).

## Manual test steps

1. `pnpm version:bump` on a scratch copy (or run then `git checkout --` the five files): all five read `0.0.101`; `pnpm version:bump minor` → `0.1.0`; `pnpm version:bump nope` → error, no file changed.
2. Change only `apps/mobile/app.json` to `0.0.101`, run `pnpm test`: the equality test fails; revert.
3. `pnpm api:local`, then `curl -sI -H 'X-BeStats-App-Version: 0.0.100' http://localhost:3000/api/v1/movies/550` → 200; with `0.0.99` → 426.
4. Open the PR: the `version` job passes. After merge, `gh release view v0.0.100` shows the release.
