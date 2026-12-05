# Plan: `apps/server` and a mobile first repo (scope M5)

## Goal

You end up with a repo that reads app first. `apps/web` becomes `apps/server` (package `@bestats/server`), `pnpm dev` starts Expo, `pnpm dev:server` starts the server, and the docs describe the Expo app as the product and the server as its backend. Nothing the app or the server does changes.

## Inspected code

- `docs/scope/scope.md`, M5 (the Done when below comes from it). No spec governs M5; the scope line is the brief.
- Root `package.json` scripts (`dev`, `build`, `start`, `test:watch`, `test:coverage`, `tmdb:live`, `igdb:live`, `perf:ceilings` all filter `@bestats/web`).
- `apps/web/package.json`, `netlify.toml`, `deploy-config.test.ts` (pins the build command), `security-boundary.test.ts` (`const WEB = "apps/web"`), `design-tokens-boundary.test.ts` (reads `apps/web/app/...`).
- `packages/core/scripts/{tokens,app-links,version}.ts` (write into or read `apps/web`), `packages/core/AGENTS.md`, a few core comments.
- `scripts/dev-docker.sh`, `scripts/api-local.sh`, `biome.json`, `.gitignore`, `pnpm-workspace.yaml` comment, `.github/workflows/checks.yml` (runs root scripts only, no path, so it needs no change), `release.yml` (no web path).
- Root `AGENTS.md` (20 `apps/web` mentions, links to 7 nested files), `README.md`, `docs/deploy.md` (package directory row, setup steps, CLI deploy with `--filter @bestats/web`), `docs/store-privacy-labels.md`.
- SQL comments in `supabase/schemas/` and `supabase/tests/`, `supabase/config.toml` (comments that name `apps/web/...` files).
- Mobile comments that name web files (`tracking-icons.tsx`, `legal-logos.test.ts`, `query-client.ts`).
- Every spec in `docs/specs/`: each one is still cited by surviving code or docs (0001 to 0039, with 0034 to 0036 as children of 0033), so today none would go. I recount after the AGENTS changes.
- An untracked leftover `apps/web/apps/web/.netlify/` from an old CLI run inside the package folder.

## Skills used

`develop` (this plan). No schema, RLS or Supabase work, so the Supabase skills are not needed.

## Decisions and assumptions

1. **Rename with history.** `git mv apps/web apps/server`, then `pnpm install` to relink the workspace. The package name becomes `@bestats/server`.
2. **Scripts** (your answer): `pnpm dev` runs `pnpm --filter @bestats/mobile start` (Expo dev server). `pnpm dev:server` runs `next dev` for the server. `pnpm dev:docker` stays the server against the local Supabase stack. `build`, `start` and the other filtered scripts point at `@bestats/server`.
3. **Web only AGENTS files** (your answer): `apps/server/components/AGENTS.md` and `apps/server/lib/seo/AGENTS.md` go. Their still true rules (plate rule on the one glass pill, no Client Components, footer contents, store pills switch, the SEO rules about absolute URLs and prerendered robots and sitemap) become a short "The three pages" section in `apps/server/app/AGENTS.md`. The server's own nested files (`app/`, `lib/tracking/`, `lib/auth/`, `lib/tmdb/`, `lib/igdb/`) move with the folder and stay. `apps/server/AGENTS.md` stays (`next dev` writes it).
4. **Root `AGENTS.md`**: sections 1 to 14 keep their numbers and titles. Edits make it app first: the intro says the product is the Expo app and the server answers its `/api/v1` plus three pages; section 3 (UI) leads with the app's UI rules and points at `apps/mobile/AGENTS.md`, with the web pages as a short note; section 5 (Structure) lists `apps/mobile`, `apps/server`, `packages/core`; section 6 (Stack) leads with Expo; every path and link uses `apps/server`. No rule changes meaning.
5. **Historical records stay as written.** Old specs and old plans in `prompts/` describe the repo at their time, so their `apps/web` paths are not rewritten (and `/develop` never edits spec content). Live docs (`AGENTS.md` files, `README.md`, `docs/deploy.md`, `docs/store-privacy-labels.md`, scope code pointers) and code comments are updated.
6. **Specs**: any spec no surviving code or live doc cites after step 3 is deleted. Today that is none; I report the recount.
7. **Netlify** (your answer): the repo changes first. Before merge I ask your approval, then set the site's package directory to `apps/server` and run one production deploy from the root with `--filter @bestats/server` (15 of 300 credits). Until that setting changes, a Netlify deploy of `main` would fail, so the setting change and the merge go together.
8. The leftover untracked `apps/server/apps/` folder is deleted (it is gitignored build output from an old CLI run).

## Expected files

- Moved: everything under `apps/web/` to `apps/server/`.
- Edited: `package.json`, `apps/server/package.json`, `apps/server/netlify.toml`, `apps/server/deploy-config.test.ts`, `apps/server/security-boundary.test.ts`, `apps/server/design-tokens-boundary.test.ts`, `apps/server/app/api/v1/upstream-routes.ts`, `apps/server/app/AGENTS.md`, `packages/core/scripts/{tokens,app-links,version}.ts`, `packages/core/AGENTS.md`, `packages/core/src/` comments, `packages/core/vitest.config.mts`, `scripts/dev-docker.sh`, `scripts/api-local.sh`, `biome.json`, `.gitignore`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `supabase/` comments, mobile comments, `AGENTS.md`, `README.md`, `docs/deploy.md`, `docs/store-privacy-labels.md`, `docs/scope/scope.md`.
- Deleted: `apps/server/components/AGENTS.md`, `apps/server/lib/seo/AGENTS.md`.

## Requirements (from the scope's Done when)

- R1. CI (`typecheck`, `lint:ci`, `test`, `build`, `version`) passes with the new path.
- R2. Netlify builds and serves the site from `apps/server`.
- R3. The boundary tests (security, design tokens, legal, purity, version) pass and still scan the whole workspace.
- R4. Every link in every `AGENTS.md` file resolves.
- R5. `docs/specs/` holds only cited specs.
- R6. `pnpm dev` opens the Expo dev server; `pnpm dev:server` runs the server.
- R7. The README leads with the app.

## Security considerations

No auth, RLS or data change. The security boundary test keeps scanning the whole workspace; I check that it still fails on a planted service role key read under the new path, so the rename cannot silently narrow it. `.env.local` moves with the folder (gitignored); you may need to copy it if your tools cache the old path.

## Acceptance criteria

- AC-1. No tracked file outside historical specs and old plans mentions `apps/web` or `@bestats/web` (`git grep` proves it).
- AC-2. `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass from the root.
- AC-3. A small link check over every `AGENTS.md` finds no broken relative link.
- AC-4. `pnpm dev` starts Expo; `pnpm dev:server` and `pnpm dev:docker` start Next on the server.
- AC-5. The app on the simulator still loads Home and a title page against `pnpm dev:docker`.
- AC-6. With your approval: Netlify's package directory says `apps/server`, a production deploy succeeds, and `/`, `/privacy`, `/api/v1/genres` answer as before.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm version:check`, the `git grep` from AC-1, a one off AGENTS link check script (not committed). No `pnpm test:db`: SQL changes are comments only.

## Manual test steps

1. `pnpm install`, then `pnpm dev`: the Expo dev server starts with its QR code.
2. In another terminal `pnpm dev:docker`: Next starts on port 3000 from `apps/server`; open `http://localhost:3000`, `/privacy`, `/terms`.
3. Open the app in the iOS simulator: Home, a show page and the library load.
4. After the Netlify change and deploy: open `https://bestats-app.netlify.app/`, `/privacy`, and `curl -s https://bestats-app.netlify.app/api/v1/genres?type=movie` answers JSON.

## Commits (small, each builds)

1. `refactor(server): rename apps/web to apps/server` (move, package name, scripts, paths in code and tests).
2. `docs(agents): describe the repo app first` (root and nested AGENTS, folded pages section).
3. `docs: lead the README and runbook with the app` (README, deploy, store labels, scope pointer).
4. `chore(release): 0.0.111`.
