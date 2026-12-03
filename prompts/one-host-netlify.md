# M4: One host, Netlify

## Goal

Vercel goes. Netlify (`https://bestats-app.netlify.app`, live as the primary host since 2026-11-25) becomes the only host, the App Link and Universal Link host, the Supabase `site_url` and the only origin in the Supabase redirect allow list. The repo keeps no `vercel.json` and no Vercel reference outside historical records. The Supabase config push and the Vercel project shutdown happen only after you say yes.

Done when (scope M4): no `vercel.json` or Vercel reference is left; `associatedDomains`, the App Link host and the Supabase auth URLs name the Netlify domain; the config push and the Vercel shutdown happen only with your approval.

## Inspected

- Every file `git grep -i vercel` finds outside `docs/specs/`, `.agents/` and the lock file (38 files).
- `apps/web/vercel.json`, `apps/web/netlify.toml`, `apps/web/deploy-config.test.ts` (the TOML reader, the `vercel.json` suite, the redirect list suite).
- `supabase/config.toml` (`[remotes.production.auth]`, the `token_refresh` comment).
- `packages/core/src/links/app-links.ts` (`APP_LINK_HOST`) and its test, `apps/mobile/app.json` (`associatedDomains`, four Android intent filters), `apps/mobile/src/lib/native-intent.test.ts`.
- `packages/core/src/legal/operator.ts` (`BACKUP_HOST`, `PROCESSORS`, `SUPABASE_REGION` comment, `LEGAL_LAST_UPDATED`), `apps/web/app/privacy/page.tsx` and its test, `apps/web/lib/legal/boundary.test.ts`, `docs/store-privacy-labels.md`.
- `apps/web/lib/region.ts`, `region.test.ts`, `region-boundary.test.ts`, `packages/core/src/catalog/region.ts` and its test, `apps/web/app/api/v1/extras.test.ts`.
- `apps/web/lib/seo/site.ts` (`isIndexableDeployment`) and its test, `app/robots.test.ts`, `app/sitemap.test.ts`, `.env.example`.
- `docs/deploy.md` (The facts, sections 4, 5, 6, 13), `README.md`, root `AGENTS.md`, `apps/web/app/AGENTS.md`, `lib/seo/AGENTS.md`, `lib/tmdb/AGENTS.md`.
- `apps/mobile/.env.production.local` already points at `https://bestats-app.netlify.app`. The phone signs in straight to Supabase (`apps/mobile/src/app/sign-in.tsx`), not through a server function.

## Skills used

`develop` (this flow), `supabase` (the `config.toml` remote block and `config push`), `vitest` for the updated suites.

## Decisions and assumptions

No spec: the scope fixes the outcome and every value already has a named source (the Netlify origin is in `config.toml`, `docs/deploy.md` and the phone's production env). These are the local choices I'd make:

1. **What "no Vercel reference" covers.** Code, config, tests, `AGENTS.md` files, `README.md`, `docs/deploy.md`, `docs/store-privacy-labels.md` and `.gitignore`. Left alone because they are names or history, not hosting: the `vercel-react-native-skills` skill (a third party skill name, in `skills-lock.json`, `apps/mobile/AGENTS.md`, `prompts/mobile-first-scope.md`), the vendored vitest docs in `.agents/`, `docs/specs/` (decision history; M5 prunes uncited specs), and older plans in `prompts/`.
2. **Supabase auth URLs.** `site_url = "https://bestats-app.netlify.app"` and `additional_redirect_urls = [".../auth/callback", ".../**"]` for that one origin, the same two entry shape the local block uses. `deploy-config.test.ts` drops the backup origin and checks exactly those two.
3. **App links.** `APP_LINK_HOST = "bestats-app.netlify.app"`; `app.json` follows (`applinks:` plus the four intent filter hosts). `native-intent.test.ts` builds its URLs from `APP_LINK_HOST` instead of a literal, so the host lives in one place. This changes native config: your installed dev and release builds keep the old host until you rebuild. The `.well-known` files hold no host, so they need no change.
4. **Legal text.** `BACKUP_HOST` becomes `HOSTING_PROVIDER` (same name and location). Vercel leaves `PROCESSORS`. Netlify's purpose reads "Hosts the app's API and this information website, and keeps request logs." and its transfer line drops "When it serves the app". `/privacy` says the server functions run on Netlify's servers in Ohio, United States. `LEGAL_LAST_UPDATED` moves to the merge day (2026-12-03 unless it slips). `docs/store-privacy-labels.md` drops Vercel and its privacy and deletion URLs move to the Netlify origin. This is a material text change, so the legal read through (deploy.md section 10) applies before release.
5. **Region header.** `regionFromHeaders` reads only Netlify's `x-country`. The core comment about `XX` and `T1` stays as a guard but stops naming Vercel ("codes hosts use for an unknown country and Tor").
6. **Indexing.** `isIndexableDeployment()` reads only `CONTEXT=production`; `VERCEL_ENV` leaves the code, tests, `.env.example` and `lib/seo/AGENTS.md`.
7. **`docs/deploy.md` keeps its section numbers** (other files cite "section 13"). The facts table names Netlify only; section 4 becomes Netlify environment variables (the table moved from 13); section 5 keeps branch protection and describes the `netlify.toml` rate limit instead of the Vercel Firewall; section 6 keeps the 2026-10-04 measurement as history and says the phone now signs in straight to Supabase, so each phone's own address should count (to recheck); section 13 becomes "Netlify host" with setup, deploy and checks, minus the switch between hosts. The `config.toml` comment beside `token_refresh` follows.
8. **Root `AGENTS.md`**: surgical line edits only (section 6 stack line, the production line about `fra1`). `/sync` reconciles anything else afterwards.
9. **Vercel shutdown is yours.** I can't do it from here and won't try. The plan lists it as a manual step: delete (or at least disconnect Git from) the Vercel project `bestats`, after the Netlify deploy is checked. Your memory note "never pause Vercel" will be updated once it's gone.
10. **Remote steps, only with your yes**: `pnpm exec supabase config push --yes` after you approve the diff, and one Netlify production deploy (15 credits) so the live `/privacy` matches. I'll ask before each.
11. **Git**: branch `feat/one-host-netlify` off `main`, small conventional commits, one `chore(release): 0.0.109` bump last, then a PR with labels, you as assignee and the BeStats project set to In review. I'll ask before pushing.

## Expected files

Deleted: `apps/web/vercel.json`.

Changed:
- `supabase/config.toml`, `apps/web/deploy-config.test.ts`, `apps/web/netlify.toml` (comments), `apps/web/.env.example`, `.gitignore`.
- `packages/core/src/links/app-links.ts` and its test, `apps/mobile/app.json`, `apps/mobile/src/lib/native-intent.test.ts`.
- `packages/core/src/legal/operator.ts`, `apps/web/app/privacy/page.tsx` and its test, `apps/web/lib/legal/boundary.test.ts`, `docs/store-privacy-labels.md`.
- `apps/web/lib/region.ts`, `region.test.ts`, `region-boundary.test.ts`, `apps/web/app/api/v1/extras.test.ts`, `packages/core/src/catalog/region.ts` and its test.
- `apps/web/lib/seo/site.ts` and its test, `apps/web/app/robots.test.ts`, `apps/web/app/sitemap.test.ts`.
- Comment only: `apps/web/lib/igdb/log.ts`, `apps/web/workspace-files.ts`, `packages/core/src/auth/messages.ts`.
- Docs: `docs/deploy.md`, `README.md`, `AGENTS.md`, `apps/web/app/AGENTS.md`, `apps/web/lib/seo/AGENTS.md`, `apps/web/lib/tmdb/AGENTS.md`, `docs/scope/scope.md` (M4 status and boxes).
- Version files from `pnpm version:bump`.

## Requirements

- R1: `apps/web/vercel.json` is gone, and its test suite with it.
- R2: `[remotes.production.auth]` names only `https://bestats-app.netlify.app` (site URL, callback, wildcard); the test pins it.
- R3: `APP_LINK_HOST`, `associatedDomains` and the four Android intent filter hosts are `bestats-app.netlify.app`.
- R4: `/privacy` and `PROCESSORS` name Netlify as the only host, with functions in Ohio; `LEGAL_LAST_UPDATED` is bumped; store labels match.
- R5: the country comes only from `x-country`; indexing only from `CONTEXT=production`.
- R6: `git grep -i vercel` outside the exclusions in decision 1 finds nothing.

## Security considerations

- The redirect allow list shrinks to one https origin with no wildcard host, so no Vercel deployment (anyone's) can receive an auth redirect. The test keeps "no wildcard host".
- The config push changes production auth settings; I show you the diff first and push only on your yes.
- No secrets touched. `.env.example` keeps placeholders only.
- The region header is still never stored, logged or sent to TMDB.

## Acceptance criteria

1. `git grep -il vercel -- ':!docs/specs' ':!.agents' ':!pnpm-lock.yaml' ':!prompts'` lists only `skills-lock.json` and `apps/mobile/AGENTS.md` (the skill name), plus the files that name Vercel on purpose: the tests that prove it is gone (`apps/web/app/privacy/page.test.tsx`, `apps/web/deploy-config.test.ts`, `apps/web/lib/region.test.ts`) and the M4 entry in `docs/scope/scope.md`.
2. `deploy-config.test.ts` passes with one origin, and fails if a `vercel.app` URL returns to `config.toml`.
3. `native-intent.test.ts` and `app-links.test.ts` pass with the Netlify host.
4. `/privacy` renders "Netlify" as the host and no "Vercel"; its test checks both.
5. All checks below are green.
6. After your yes: `supabase config push` reports the new `site_url` and redirect list; the Netlify site answers the checks in deploy.md section 13.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` (server code and config change). `pnpm test:db` is not needed: no database behavior changes.

## Manual test steps

1. `git grep -il vercel` with the exclusions above: only the files acceptance criterion 1 names.
2. `pnpm dev:docker`, open `http://localhost:3000/privacy`: "Transfers outside the EEA" names Netlify and Ohio, no Vercel; "Last updated" shows the new date.
3. `curl -s localhost:3000/api/v1/movies/550/extras -H "x-country: PL" -H "X-BeStats-App-Version: <MIN_APP_VERSION>"` lists Polish providers; with `x-vercel-ip-country: PL` alone it falls back to the US. This works only locally: on Netlify the edge sets `x-country` itself and ignores the one a client sends (docs/deploy.md section 13), so there you check the country from where you are.
4. Mobile: `pnpm --filter @bestats/mobile exec expo prebuild --clean` (or your usual dev build), check `ios/*/*.entitlements` holds `applinks:bestats-app.netlify.app`; open the app on the simulator, sign in, browse a movie.
5. After your yes: `pnpm exec supabase config push` shows only `site_url` and `additional_redirect_urls` changing to the Netlify origin.
6. After your yes: Netlify deploy, then deploy.md section 13 checks 1 to 3, and `curl -s https://bestats-app.netlify.app/privacy | grep -c Vercel` gives `0`.
7. You, in the Vercel dashboard: delete the `bestats` project (or disconnect its Git repository), then `curl -sI https://bestats-app.vercel.app/` stops answering with the app.
