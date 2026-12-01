# M2: Web pages removed, simple home page

## Goal

Shrink the web app to what the mobile app needs (`/api/v1`) plus three static pages: a new home page about the app, `/privacy` and `/terms`. Every other page, its components, Server Actions, auth forms, web only code, tests, the `next-*` skills and `scripts/perf` go, and so does the "website off" system. The mobile app keeps working with no change of its own.

The design is settled in [spec 0038](../docs/specs/0038-web-pages-removed-home-page/index.md) (status Proposed). This plan follows its build plan and acceptance criteria (AC-1 to AC-13) and adds only what the code inspection turned up.

## Inspected

- `apps/web/app/` (every route folder, `layout.tsx`, `not-found.tsx`, `privacy/`, `terms/`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`), `components/layout/` (`site-footer.tsx`, `page-background.tsx`), `components/glass-pill.tsx`, `lib/seo/` (`site.ts`, `metadata.ts`, `sitemap.ts`), `next.config.ts`, `netlify.toml`, `proxy.ts`, root `package.json`, `packages/core/src/legal/operator.ts`.
- An import walk from every non test file under `app/api/v1` and `lib/api` (36 entry files). It keeps 73 files outside those folders: `lib/tmdb`, `lib/igdb`, `lib/search`, `lib/tracking` (commands, lists, `episode-state`), `lib/auth/commands`, `lib/auth/log`, `lib/auth/user`, `lib/supabase/bearer`, `lib/supabase/server`, `lib/supabase/cookie-options`, `lib/region`, `lib/env`, `lib/perf/upstream-count`, `lib/catalog-list-read`. No Client Component is reachable.
- The only reason the API reaches the cookie client: `lib/catalog-list-read.ts` imports `requestTodayUtc` from `lib/tracking/episode-state.ts`, which also imports `lib/auth/user` and `lib/supabase/server`. Moving that one helper cuts `@supabase/ssr` out of the API path.
- A second walk from the kept pages: they reach `components/layout/icon-key.tsx` and `components/tracking/tracking-icons.tsx` (both through the footer's `IconKey`, which goes) and `lib/tmdb` (only through `sitemap.ts`, which goes back to three URLs). No Client Component.
- The footer renders the TMDB and IGDB logos with `next/image` (`unoptimized`). That is the only `next/image` use the kept pages have.

## Skills used

`develop` (this flow), `vitest` for the new and trimmed tests. The Next.js 16 docs in `apps/web/node_modules/next/dist/docs/` for any App Router question (the `next-*` skills are deleted by this feature).

## Decisions and assumptions

Everything in spec 0038 applies. On top of it:

1. **Footer logos become plain `<img>` tags.** Then nothing kept uses `next/image`, so `lib/images/` (the TMDB and IGDB loader) and the `images` block in `next.config.ts` go too. The mobile app builds its own image URLs from `@bestats/core/images`, so it is not affected. The logo files and their hash tests stay.
2. **The footer keeps its credit line** ("made by" plus the GitHub handle) besides the legal links and both attributions. The spec lists only what the footer must have, and the credit line is existing content, not new.
3. **Store pills are 44px tall**: `GlassPill` with a taller size class, since its default is a 28px badge.
4. **`requestTodayUtc` moves to `lib/tracking/today.ts`**, a file with no cookie, session or Supabase import.
5. **`lib/auth/user.ts` and `lib/supabase/server.ts` stay only if something kept still imports them** after the move; the walk in task 6 decides. If they go, `@supabase/ssr` goes with them.
6. **Branch**: `feat/web-pages-removed-home-page` off `main`, small commits per build plan task, one `chore(release)` bump as the last commit, then a PR. I won't push or open the PR until you say so.
7. The uncommitted `docs/scope/scope.md` change and the `docs/specs/0038...` folder from the `/architect` run go in the first commit.

## Expected files

Added:
- `packages/core/src/store-links.ts` and its test.
- `apps/web/app/page.tsx` (home), `components/store-pills.tsx` and its test, `components/layout/site-header.tsx`.
- `apps/web/public/app-icon.png` (copied from `apps/mobile/assets/images/icon.png`).
- `apps/web/lib/tracking/today.ts`.
- `apps/web/app/routes.test.ts` (allowed route list) and `apps/web/app/no-client-components.test.ts` (import walk).

Changed:
- `app/layout.tsx`, `app/not-found.tsx`, `app/robots.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx` (tagline only), `app/privacy/page.tsx`, `app/terms/page.tsx`.
- `components/layout/site-footer.tsx`, `components/layout/page-background.tsx`.
- `lib/seo/site.ts`, `lib/seo/metadata.ts` (adds `APP_PITCH`), `lib/seo/sitemap.ts`, `lib/catalog-list-read.ts`, `lib/env.ts`.
- `next.config.ts` and its test, `netlify.toml`, `deploy-config.test.ts`, `security-boundary.test.ts`, `.env.example`.
- `packages/core/src/legal/operator.ts` (website wording, `LEGAL_LAST_UPDATED`).
- Root `package.json` (perf scripts, `typecheck`), `apps/web/package.json` (unused dependencies), `skills-lock.json`, `scripts/api-local.sh` if it calls perf, `docs/deploy.md` sections 5 and 13, `README.md` (website off line), `docs/store-privacy-labels.md` if it mentions web sign in.

Deleted:
- Routes: `app/(auth)`, `account`, `auth`, `api/search`, `coming-soon`, `finished`, `games`, `movies`, `playing`, `search`, `showcase`, `shows`, `up-next`, `upcoming`, `want-to-play`, `watched`, `watchlist`, and the route tests that cover only them.
- `proxy.ts`, `proxy.test.ts`, `public/403.html`, `private-actions-boundary.test.ts`.
- Components and `lib/` modules outside the keep set, with their tests (about 150 components; `lib/catalog`, `lib/motion`, `lib/color`, `lib/landing-metadata`, `lib/seo/json-ld`, `lib/seo/crawl`, `lib/images`, and so on, each only once the walk shows no importer).
- `.agents/skills/next-*` (5 skills), their `.claude/skills/` links and `skills-lock.json` entries; `scripts/perf/`; `app/api/v1/perf-route-map.test.ts`.

## Requirements

AC-1 to AC-13 of spec 0038, unchanged. In short: only `/`, `/privacy`, `/terms`, `/api/v1/*`, `.well-known`, robots, sitemap, the share card, the favicon and `public/` answer; everything else is a real 404. The home page shows icon and wordmark, the pitch, two "Coming soon" pills driven by `STORE_LINKS`, and the footer, with no Client Component, all prerendered. Robots and sitemap open only on the production deployment (Vercel or Netlify). Website off and `proxy.ts` are gone, no response sets a session cookie, the legal pages describe an app with an information website, and checks pass.

## Security considerations

- The cookie session path (proxy, `@supabase/ssr` server client, auth forms, Server Actions) goes, so the web has one auth path: the bearer token on `/api/v1`, with RLS unchanged.
- A new assertion in `security-boundary.test.ts` fails when a kept module imports `@supabase/ssr` or `lib/supabase/server`, so the cookie path cannot creep back.
- The three pages read no request state, so nothing private can reach a shared cache.
- `security-boundary.test.ts` and `lib/legal/boundary.test.ts` keep their rules; only file lists that name deleted paths change.
- The `/api/*` rate limit rule in `netlify.toml` stays exactly as it is.

## Acceptance criteria

The 13 criteria in spec 0038, `## Requirements`. Each build task below names the ones it satisfies.

## Build order (one commit each, every commit builds)

1. Scope and spec files from `/architect`; then `STORE_LINKS`, `APP_PITCH`, the app icon, `StorePills`, `app/page.tsx`, and the `/` redirect removed. (AC-2, AC-3)
2. `requestTodayUtc` moved to `lib/tracking/today.ts`; the API path no longer reaches a cookie client. (AC-9, AC-11)
3. Old routes, their actions and tests deleted; every `redirects()` entry removed; `next.config.test.ts` rewritten; allowed routes test added. (AC-1)
4. Slim shell: site header, trimmed footer, still background, trimmed 404; navbar, account slot and toaster dropped; no Client Component test added. (AC-4, AC-5)
5. `proxy.ts` and website off removed; `deploy-config.test.ts` rewritten. (AC-8, AC-9)
6. Import walk, then every unused component, `lib/` module, test and dependency deleted; the `@supabase/ssr` guard added. (AC-9, AC-13)
7. Robots, sitemap, `isIndexableDeployment()` with Netlify's `CONTEXT`, share card tagline, root description. (AC-7, AC-12)
8. Legal text for an app with an information website; `LEGAL_LAST_UPDATED`; store privacy labels if needed. (AC-10, AC-11)
9. `next-*` skills, `scripts/perf`, perf scripts and their CI or script steps removed; `docs/deploy.md` updated. (AC-13)
10. `chore(release): 0.0.107` (`pnpm version:bump`).

## Automated checks

From the repo root: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` (confirm `/`, `/privacy`, `/terms` and the 404 are static), and `pnpm api:local` against the local Supabase stack. No `pnpm test:db`: no database change.

## Manual test steps

You can run these after the build:

1. Start the local stack (`orb start`, then `pnpm exec supabase start`) and `pnpm dev:docker`.
2. Open `http://localhost:3000/`: you should see the app icon and "BeStats", the pitch, two "Coming soon" pills that are not links, and the footer with Privacy, Terms, TMDB and IGDB. Try it at phone width and with Tab: only the header link and footer links take focus.
3. Open `/privacy` and `/terms`: same header and footer; the text mentions no web sign in or web cookies, and shows the new Last updated date.
4. Open `/shows`, `/movies/550`, `/sign-in`, `/reset-password/app` and `/api/search`: each shows "Page not found" with a link home, and the network tab shows status 404.
5. Open `/robots.txt` (locally: disallows everything) and `/sitemap.xml` (locally: empty).
6. In the browser dev tools, check that no response sets an `sb-` cookie.
7. Start the mobile app on the simulator against your machine, open a title, mark something, and open Privacy and Terms from the About screen.

## Results

Built on 2026-12-01 on `feat/web-pages-removed-home-page`, in 9 commits plus the version bump.

What changed from the plan:

- Tasks 3 and 4 landed as one commit: once the routes went, the components behind them no longer typechecked without their Server Actions, so the slim shell and those components went in the same commit to keep every commit building.
- `scripts/perf/routes.ts` moved to `apps/web/app/api/v1/upstream-routes.ts` (without its exclude list), because `upstream-calls.test.ts`, which the spec keeps, imports it.
- `NEXT_PUBLIC_AUTH_EMAIL_DELIVERY`, `getAuthEmailDelivery()` and `publicEnvProblems()` went too: after the walk, nothing read them.
- `app/glass-contrast.test.ts` keeps the deleted sheets' 60% backdrop dim as a constant until M3.
- `shadcn` and `tw-animate-css` stay: `globals.css` still imports their CSS. M3 owns the stylesheet.

Checks, run from the repo root:

- `pnpm typecheck`: passed (core, web, mobile).
- `pnpm lint`: passed (621 files, 1 info, no errors).
- `pnpm test`: passed (core 955 passed and 1 skipped; web 1133 tests in 82 files; mobile 551 tests in 72 suites).
- `pnpm build`: passed. `/`, `/privacy`, `/terms`, `/_not-found`, `/robots.txt`, `/sitemap.xml` and `/opengraph-image` are static; no proxy in the output.
- `pnpm api:local`: passed (17 tests) against the local stack.
- Runtime (`pnpm dev:docker`): `/`, `/privacy`, `/terms`, `/robots.txt`, `/sitemap.xml`, `/opengraph-image`, the favicon, icon and logo answered 200; `/shows`, `/movies/550`, `/sign-in`, `/reset-password/app`, `/auth/callback`, `/showcase`, `/api/search`, `/watchlist` and `/403.html` answered 404; `/api/v1/config` 200 and `/api/v1/me/library` without a token 401; no `Set-Cookie` on any page or API answer; local robots disallows everything and the sitemap is empty. The home page and the 404 were checked at 390px and 1280px.
- Not run: the app on the simulator (manual step 7).
