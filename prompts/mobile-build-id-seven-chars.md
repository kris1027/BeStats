# Build ID: always 7 characters

## Goal

Fix the failed iOS `development-simulator` build of `main` at `c33fac0b` (EAS build `1e6c8002`). Its "Configure expo-updates" phase stopped on a runtime version mismatch: the fingerprint includes `extra.buildId`, which EAS computed as `c33fac0` and the Mac as `c33fac0b`.

## Inspected

- `apps/mobile/app.config.ts`, `buildId()`: on EAS it slices `EAS_BUILD_GIT_COMMIT_HASH` to 7 characters; elsewhere it runs `git rev-parse --short HEAD`, which prints more than 7 characters when the 7 character prefix is ambiguous in the repo (it printed 8 for `c33fac0b`).
- `apps/mobile/src/lib/native-intent.test.ts`: checks `buildId` only by pattern (`/^[0-9a-f]{4,40}$/`) and by the EAS variable.
- The build log's fingerprint diff: only `extra.buildId` differed.

## Skills used

None beyond the repo rules.

## Decisions and assumptions

1. The git branch reads the full SHA (`git rev-parse HEAD`) and slices it to `SHORT_SHA_LENGTH`, exactly as the EAS branch does, so both always agree.
2. Out of scope, noted for later: `extra.buildId` is in the fingerprint, so every commit gets a new runtime version and an EAS Update never reaches a build from an earlier commit. That is its own decision.

## Expected files

- `apps/mobile/app.config.ts`
- `apps/mobile/src/lib/native-intent.test.ts`
- the release bump files

## Requirements

- `buildId()` is always exactly 7 hex characters when it is defined, from either source.
- For the same commit, the git branch and the EAS branch give the same value.

## Security considerations

None: a commit SHA is public repository metadata (AGENTS.md section 11).

## Acceptance criteria

- The test proves the git branch returns 7 characters equal to the first 7 of `git rev-parse HEAD`.
- The `development-simulator` build of the merged `main` passes "Configure expo-updates" and finishes.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`.

## Manual test steps

1. In `apps/mobile`, run `npx expo config --type public | grep buildId`: expect 7 characters.
2. After merge, run `npx eas-cli@latest build --profile development-simulator --platform ios`: expect it to finish.
3. Install it on the simulator and open the app: Home loads.
