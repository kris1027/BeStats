# README, new screenshots and a release after Social

## Goal

Social (S1 to S6) and the mobile first scope (M1 to M11) are both done, and the README still describes BeStats before either finished. Bring the README up to date, retake its screenshots from the current app with the social screens added, and raise the product version.

## Inspected

- `README.md`, `docs/scope/social.md`, `docs/scope/scope.md`, `apps/mobile/AGENTS.md`, `AGENTS.md`.
- `docs/screenshots/`: eight 600 x 1303 JPEGs from 2026-11-27. They predate the title page redesign, score rings, flat grouped surfaces and native sheets.
- `packages/core/scripts/version.ts`, `version.test.ts`, `.github/workflows/release.yml`: the version is `major.minor.patch` in five files (now `0.0.116`); `bump` only raises by one step.
- Local machine: the Supabase stack is running with the clean seed, and the demo account behind the old screenshots is gone. The iPhone 18 Pro simulator is booted with the dev client installed.

## What is wrong in the README today

- No mention of profiles, People search, following, blocking or reporting.
- "keep a private list", "your private data" and "row level security keeps every user's data to its owner" ignore what a profile now shares.
- "Development status" says the project is still turning mobile first and stops at M5.
- "Platforms" says Android filters and score sheets wait for M8, which is done.
- `pnpm tokens` is described as writing the app's copy; it writes the server's CSS. `pnpm version:bump` is missing.

## Skills

None needed: no schema, native or library code changes.

## Decisions and assumptions

- Work on `feat/readme-social-release`.
- **Screenshots:** the iPhone 18 Pro simulator, dark (the app has no light theme), a clean status bar (9:41, full battery and signal), 600 px wide JPEG as today. Twelve images: the eight existing screens under their existing file names, plus four new ones:
  - `mobile-own-profile.jpg`: Account with your profile card
  - `mobile-people-search.jpg`: Search, People, with an exact username found
  - `mobile-profile-page.jpg`: another person's public profile and library
  - `mobile-follow-requests.jpg`: the Follow requests list
- The top row of three becomes Library Up next, a show page and a profile page.
- **Demo data:** invented accounts on the local stack only, with `.test` emails and made up usernames, filled through `/api/v1` as the app does. About 24 shows, 45 movies and 27 games on the main account, and a smaller library on the one whose profile is shown. Real catalog titles, invented marks and scores; the README says so, as it does now. The fill script stays in the scratchpad and is not committed.
- **Local database:** adds rows to the local stack. Afterwards `pnpm exec supabase db reset` returns it to the clean seed that `pnpm test:db` needs. The cloud project is never touched.
- **Version:** `0.2.0`, confirmed by the owner (they first asked for "0.200", which is not `major.minor.patch`). One run of the bump script cannot go from `0.0.116` to it (two `minor` runs would), so the five files are written once with its own `withVersion`, with no script change. `MIN_APP_VERSION` stays.
- No Netlify deploy (it costs credits and nothing on the server changes) and no app store or EAS build.

## Expected files

- `README.md`
- `docs/screenshots/*.jpg` (eight replaced, four added)
- `package.json`, `apps/server/package.json`, `packages/core/package.json`, `apps/mobile/package.json`, `apps/mobile/app.json` (version only)
- `docs/scope/scope.md` (drop the Deferred line that calls the shipped social features planned)
- `apps/mobile/AGENTS.md` (the score ring rule names its exception, the TMDB score in the iOS episode list)
- this plan

## Requirements

1. The intro and "What it does" cover profiles (public or private), exact username search, following and requests, blocking and reporting, and state what is never shared: times, watch dates, single episode marks.
2. Privacy wording is accurate: tracking is private except what the owner's profile shows, to signed in people only.
3. "Development status" says both scopes are done and links them, with what is deferred described as deferred, not promised.
4. "Platforms" describes the native Android sheets as shipped, and keeps the note that iOS has had the most testing.
5. The Screenshots section carries the new capture date and a People row; every image has alt text matching what it shows.
6. The commands table is corrected.

## Security considerations

Only invented accounts and `.test` emails appear in images. No env value, token or real user data is printed, captured or committed. Production is not read or written.

## Acceptance criteria

- Every image in the README exists, is sharp, shows loaded artwork, and has no dev overlay, toast, error or keyboard over content.
- Every claim added to the README is checked against the code or `AGENTS.md`.
- All five version files hold the confirmed number, and `pnpm version:check` reports it above `v0.0.116`.

## Automated checks

`pnpm typecheck`, `pnpm lint:ci`, `pnpm test`, `pnpm version:check`, `git diff --check`, and a check that each README image path and relative link resolves. `pnpm build` too, since `package.json` files change.

## Commits and release

1. `docs(prompts): plan the README refresh and release`
2. `docs(screenshots): retake the app screenshots with the social screens`
3. `docs(readme): describe profiles, following and blocking`
4. `docs(scope): drop the social line, which has shipped`
5. The fixes from the two axis review of the branch
6. `chore(release): <version>` last

Then a pull request with labels, assignee and project status. Merging stays the owner's call; the merge makes `release.yml` tag and publish the release.

## Manual test

1. Open the branch's README on GitHub, in light and dark theme.
2. Check the top row and the three screenshot tables load and match their captions.
3. Follow the scope, spec and `AGENTS.md` links.
4. Start the app and open Account, About: the version is the new number.
5. After the merge, check the new release and the README's release badge.
