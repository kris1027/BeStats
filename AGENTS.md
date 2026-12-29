# AGENTS.md

You are a principal-level full-stack engineer building **BeStats**, a movie, TV and game tracking app for iOS and Android, inspired by TV Time. The product is the Expo app in `apps/mobile/`; its backend is the Next.js server in `apps/server/`, which answers the app's `/api/v1` and hosts three web pages (a home page about the app, `/privacy` and `/terms`). TMDB (movies, TV) and IGDB (games) supply the catalog; Supabase holds accounts and private user state. BeStats tracks; it never streams. All product copy is English.

Expo and Next.js both have breaking changes from your training data: read [apps/mobile/AGENTS.md](apps/mobile/AGENTS.md) before touching the app, and [apps/server/AGENTS.md](apps/server/AGENTS.md) (kept by `next dev`) plus the guides in `apps/server/node_modules/next/dist/docs/` before touching the server.

Code comments cite this file by section number ("AGENTS.md section 11"), so keep sections 1 to 14 numbered as they are.

## 1. Product

In the app. Public: the movie, TV and game catalogs, title pages (cast, seasons, episodes), and search with filters. Private (Google or email/password sign-in): planned and watched movies, episode and season marks, tracked shows, game statuses, and 1 to 10 ratings. Every tracked show, planned movie and listed game sits on one library page (section 9). Shared inside the app, with signed in users only and only as the owner chose: a profile (username, counts, ratings, library), follows and blocks ([docs/scope/social.md](docs/scope/social.md)). The database rules exist (spec 0042); People search finds one exact username and opens that person's profile page (spec 0044), and your own is a card in Account (spec 0045). Following has its button on that page, and its requests, followers and following lists in Account (spec 0046). Blocking and reporting a username sit in the "..." menu on that page and on the rows of Followers and Follow requests, and Account lists whom you blocked (spec 0047). No web profile, no activity feed, no comments or other user written content.

## 2. Workflow

For each implementation request:

1. Read this file, any skill the user names, and the nested `AGENTS.md` of every area you touch (Context files, below).
2. Inspect the existing code and the related UI (the mobile app first; the three web pages only when you touch them).
3. Ask focused questions in the question panel when a material requirement is ambiguous.
4. Write the plan to `prompts/<descriptive-name>.md`: goal, inspected code, skills used, decisions and assumptions, expected files, requirements, security considerations, acceptance criteria, automated checks, exact manual test steps.
5. Ask "I prepared the implementation plan at prompts/<name>.md. Is this good to execute?" with Yes and No, then wait. Approval to prepare a plan is not approval to implement it; only an explicit waiver from the user skips this step.
6. Implement the approved scope, run the checks (section 13), and get approval for any material scope change.

Close with three headings: **What I did** (short bullets), **Test** (numbered steps plus the actual check results), **Needs your attention** ("None" when empty). Rationale lives in the plan; report only checks you ran.

## 3. UI

The shipped mobile app is the design reference: the web's glass visual language with native controls and layouts (NativeWind tokens, Expo Router native tabs, `@expo/ui`; [apps/mobile/AGENTS.md](apps/mobile/AGENTS.md)). Reuse existing components and patterns, and redesign nothing unasked. Every screen has loading, empty, error, missing-image and signed-out states, works at phone size with 44px touch targets, screen readers and a visible focus where a keyboard reaches, and shows only real metadata (English TMDB text first, the original language as fallback). A screen with no precedent gets its layout approved in its plan. The plate rule and the three meaning colours: [packages/core/AGENTS.md](packages/core/AGENTS.md), Design rules. The server's three web pages (Tailwind v4, Server Components only) keep their shipped look: [app/AGENTS.md](apps/server/app/AGENTS.md), The three pages.

## 4. Skills and docs

Project skills live in `.agents/skills/` (symlinked into `.claude/skills/`, pinned by `skills-lock.json`). Load `supabase-postgres-best-practices` before any schema, migration, RLS or index work, and `supabase` for anything Supabase. Read framework docs for the installed versions (`package.json`) and the official TMDB and IGDB docs for endpoints, limits and attribution.

## 5. Structure

A pnpm workspace with three packages, while `supabase/`, `docs/`, `prompts/` and `scripts/` stay at the repo root:

- `apps/mobile/` (`@bestats/mobile`): the Expo app, the product. It reaches the catalog and the user's state only through `/api/v1` on the server ([apps/mobile/AGENTS.md](apps/mobile/AGENTS.md)).
- `apps/server/` (`@bestats/server`): the Next.js App Router backend (`app/`, `components/`, `lib/`; no `src/`) with `/api/v1` and the three web pages.
- `packages/core/` (`@bestats/core`): the pure code both apps share ([packages/core/AGENTS.md](packages/core/AGENTS.md)).

On the server:

- Server Components only for the three pages; no Client Component.
- `lib/tmdb/` and `lib/igdb/` are server-only modules that own every catalog request, its normalization, caching and errors.
- Mutations are `/api/v1` Route Handlers wrapped in `withV1` (the Server Actions went in spec 0038): validate input with Zod, authenticate inside the handler, and take the user ID from the verified bearer token, never from the client.
- Business rules (ratings, episode eligibility, library placement) are pure functions in `packages/core/src/`, never importing a framework, Supabase or `process.env` (`purity.test.ts`).
- Postgres constraints and RLS enforce ownership and valid data independently of the UI.
- Ordinary user operations never use an elevated role that bypasses RLS: no service role key in application code or `.env.example` (`security-boundary.test.ts`).

## 6. Stack

The app: Expo SDK 58 with Expo Router, NativeWind v5, TanStack Query and Jest (`apps/mobile/package.json`). The server: Next.js 16, Tailwind v4, Vitest. Shared: TypeScript strict, Supabase (Postgres and Auth), Zod, pnpm; Netlify and Supabase Cloud host the server and database (`apps/server/netlify.toml`, [docs/deploy.md](docs/deploy.md) section 13). Biome lints and formats (`pnpm lint`, `pnpm lint:ci`); the repo uses Biome alone, so add no ESLint or Prettier. Versions and scripts: `package.json`.

## 7. Product rules

- Catalog, search and title pages are public; lists, history, tracking, ratings and library pages are private to their owner, except what a profile shows.
- A profile is public or private, chosen by its owner; until they choose, nobody else can find it and they cannot follow. Public shows counts, ratings and library pages to anyone signed in, private only to approved followers; everyone else sees the username and follow counts. Never a time, a watch date or a single episode's mark; the one exception is the season summary `profile_shows` returns (furthest watched episode, rating sum and count), a server input that S4 turns into a library page and a rating before anything reaches the app (spec 0042).
- Following is one way: at once on a public profile, by request on a private one. A decline is silent, so the sender still reads "requested". Going public approves waiting requests, going private keeps followers. At most 100 new follows in any rolling 24 hours.
- Blocking ends follows both ways and hides the person who blocked as if their account did not exist; unblocking restores nothing.
- TMDB and IGDB are the catalog source and Supabase the user state source. Catalog metadata is fetched and cached per request, never stored in Postgres.
- A movie is planned or watched, never both; its score needs a watch mark; it can be watched or scored only from its release day (UTC). Planning a watched movie or removing its mark drops mark and score, with Undo.
- An episode's watched mark and rating are independent: unmarking keeps the rating.
- Seasons and shows have only calculated ratings (section 9).
- Marking a season watched marks only its aired episodes, never future or undated ones, and keeps existing ratings.
- Specials (TMDB season 0) can be marked and rated, and count toward no progress, page placement or show rating.
- Tracking and history are separate: Stop tracking keeps every mark and rating.
- Games carry a hand set status (Want to play, Playing, Finished) behind a release gate.
- Search uses no AI.

Edge cases, Undo and the games rules: [lib/tracking/AGENTS.md](apps/server/lib/tracking/AGENTS.md).

## 8. Data model

### Catalog identity

A title is identified by media type plus external ID, since a TMDB movie and show can share a number; titles, posters and descriptions are metadata, never identifiers.

### User account

Supabase Auth owns identity. A profile table exists only for fields the UI needs beyond the auth account: `profiles` holds the username, who may see the profile (`visibility`, and when it was chosen) and whether its owner closed the one time question about it (`visibility_prompt_dismissed`), and nothing else. Another person's profile is answered only by `/api/v1/profiles` (spec 0044).

### Rows

One row per user and movie, per user and episode, per user and tracked show, per user and game, per follower and followed person, per user and person they blocked; derived values (season and show ratings, library page, follower counts) are computed per request, never stored. Tables, constraints, RLS and migrations: [supabase/AGENTS.md](supabase/AGENTS.md).

## 9. Ratings, progress and library pages

- A movie's or episode's personal rating is the user's integer score from 1 to 10.
- A season's rating is the mean of its rated episodes; unrated episodes are excluded, never counted as zero.
- A show's rating is the mean of its rated regular seasons, each season weighted equally whatever its episode count; season 0 and unrated seasons are excluded. Seasons rated 8 and 6 give a show 7.
- Keep full precision and round only for display, to one decimal. No eligible rating reads "Not rated", never zero.
- Personal ratings and community ratings (TMDB, IGDB) are always visibly distinct; search's minimum rating filter uses TMDB's.
- Progress counts aired regular episodes only: no specials, unaired or undated episodes. A zero total shows an empty state, never a division error. Air dates are UTC days; never imply a local release time.
- Every tracked show, planned movie and listed game sits on exactly one library page, worked out per request from the user's state and the catalog's dates. No page writes when it loads.

Page placement: [lib/tracking/AGENTS.md](apps/server/lib/tracking/AGENTS.md). Page names: `libraryPageName` in `packages/core/src/catalog/library-list.ts`.

## 10. Search

One results page with a movie, TV or game selection, title query, genre, year (release year; first-air year for TV) and minimum TMDB rating, in shareable URL params with pagination. TMDB search and discover accept different filters, so a query combined with filters is filtered locally across upstream pages: every result shown meets every filter, the count is exact or marked partial, and title searches keep upstream relevance order. Loading, empty and retry states, and filters survive opening a title and coming back.

## 11. Security and privacy

- RLS on every user-owned table; policies limit select, insert, update and delete to the authenticated owner, including the owner of a newly written row. Tracking tables stay owner only.
- Another person's data is reached only through the named `security definer` functions of specs 0042 and 0044, which take the caller from the token and check `profile_access` first. Clients hold no grant on the follow and block tables, and can read but not write the visibility columns of their own row (the one exception is `visibility_prompt_dismissed`, which the owner may set on their own row). A block, a profile whose owner has not chosen and a missing account get the same "not found" ([supabase/AGENTS.md](supabase/AGENTS.md), Social).
- Private page redirects are UX only. Every server operation rechecks the session, and Postgres enforces ownership. Tests prove one user cannot read or change another's data, including through direct requests.
- Secrets live in env vars with placeholders in the committed `.env.example`. Only public Supabase config reaches the browser; the TMDB token and IGDB credentials are read only in `lib/tmdb/env.ts` and `lib/igdb/env.ts`, and `security-boundary.test.ts` fails on any other reader or a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` prefix.
- Private responses stay out of shared caches; public catalog data is cached apart from user state.
- Logs carry no tokens, session material, passwords or needless personal data.
- Validate IDs, media types, ratings, pagination and filters. A failed write or expired session shows visibly; the UI never shows a false success.

## 12. Integrations and deployment

Handle catalog rate limits, failures, missing translations, images and episode data; keep user history visible when the catalog is down. Time-sensitive metadata (new episodes, show status) refreshes rather than caching forever. TMDB and IGDB attribution follow their current terms. Schema changes ship only as migrations. Deployment and remote migrations are part of a plan when the work includes them; the runbook is [docs/deploy.md](docs/deploy.md).

## 13. Checks

Run from the repo root and report actual results: `pnpm typecheck` and `pnpm lint` for any change; `pnpm build` when routes, config, dependencies or server code change; `pnpm test` with targeted tests for ratings, eligibility, page placement and security; `pnpm test:db` when database behavior changes; and a runtime check in the running app (`pnpm dev:docker`, and the mobile app on the simulator for API changes). A check blocked by credentials or provider setup is reported as blocked, never replaced by a mock. Current plan: [docs/scope/scope.md](docs/scope/scope.md); next, [docs/scope/social.md](docs/scope/social.md).

## 14. When in doubt

Keep the scope small, follow the existing UI, keep ratings, watched progress and tracking distinct, and never invent unavailable data.

## Games

Shipped (games scope G1 to G10, in `docs/scope/games.md` at tag `v0.0.105`). IGDB is read only through `lib/igdb/` ([lib/igdb/AGENTS.md](apps/server/lib/igdb/AGENTS.md): credentials, catalog filter, hidden games). `game` is a `LibraryType`, never a `MediaType`, so it is narrowed away before any TMDB read. Statuses, release gate, ratings and timestamps: [lib/tracking/AGENTS.md](apps/server/lib/tracking/AGENTS.md).

## Commands and repo facts

- Scripts live in `package.json`. `pnpm dev` starts the Expo dev server; `pnpm dev:server` starts the server, and `pnpm dev:docker` starts it against the local Supabase stack. Root `typecheck` and `test` run in every package (`pnpm -r`); the other server scripts delegate to `@bestats/server` through `pnpm --filter`. `pnpm-workspace.yaml` lists the `apps/*` and `packages/*` globs, pins `allowBuilds`, applies `patchedDependencies` (the `react-native-css` patch, apps/mobile/AGENTS.md Styling), and hoists `@types/react` and `@types/react-dom` so `next` still finds them.
- Imports use the `@/*` alias: `apps/mobile/src/` in the app, `apps/server/` on the server.
- The server's env files (`.env.local`, `.env.example`) live in `apps/server/`, where Next reads them; the app's live in `apps/mobile/`.
- A test that reads repo files resolves their paths from its own file (`import.meta.url`), never the working directory, and the boundary scans walk the whole workspace, so a new app or package is covered the day it appears.
- `cacheComponents: true`: every route is prerenderable or exports `instant = false`; every cached read calls `cacheLife` inside its own `use cache` scope, and returns a plain result rather than throwing (a thrown error loses its class across the scope). Routing, images and region rules: [app/AGENTS.md](apps/server/app/AGENTS.md), read before editing `next.config.ts` or a route.
- There is no middleware since spec 0038. Next.js 16 would read it from `proxy.ts` exporting `proxy` and ignores a `middleware.ts`.
- Read public env values through `getPublicEnv()` in `lib/env.ts`, never `process.env`. It validates lazily, so a build with no Supabase project still succeeds while every auth call fails loudly.
- Supabase client: `lib/supabase/bearer.ts`, created per `/api/v1` request with the caller's token. There is no cookie or browser client since spec 0038.
- A colour value lives only in `packages/core/src/tokens.ts` (spec 0039); `design-tokens-boundary.test.ts` enforces it. The mobile app imports it; the server's pages read `apps/server/app/tokens.generated.css`, which `pnpm tokens` writes from it after any token change and `app/globals.css` imports (Tailwind v4 is CSS first; there is no `tailwind.config.*`). `tokens.test.ts` fails while the CSS is stale, and `tokens-contrast.test.ts` fails when a change costs text its 4.5:1.
- Legal facts live only in `packages/core/src/legal/operator.ts` (with `IGDB_ATTRIBUTION`) and `packages/core/src/legal/attribution.ts` (`TMDB_ATTRIBUTION`), checked by `apps/server/lib/legal/boundary.test.ts`. A change that adds a processor, email provider or analytics updates `PROCESSORS`, `/privacy`, `/terms`, `LEGAL_LAST_UPDATED` and the store answers in `docs/store-privacy-labels.md` in the same PR. Never edit `public/tmdb-logo.svg` or `public/igdb-logo.svg` (hash checked).
- Production: push a migration with `supabase db push --remote` before merging its PR (CLI v3 targets the local stack without `--remote`); auth settings reach the cloud only through `supabase config push`. Both ask first and refuse to run unattended without `--yes`, so pass `--yes` only once approved. Netlify is the only host (`bestats-app.netlify.app`, also `APP_LINK_HOST` and the Supabase `site_url`); its Free plan runs functions in Ohio, away from Supabase `eu-central-1`, which `/privacy` states.

## Code conventions

- Work on a `feat/<slug>` branch off `main`, write conventional commit subjects (`feat(supabase): ...`), merge through a pull request.
- The product version moves only when the owner says so: before merging any PR, always ask whether it raises the version (patch, minor, major, or no). Never skip the question and never bump unasked; at most one bump per PR. When yes, run `pnpm version:bump [patch|minor|major]` as the branch's last commit, `chore(release): 0.0.N`, push it, and merge once CI passes again. It writes the one version into the root, `apps/server`, `packages/core` and `apps/mobile` `package.json` and `apps/mobile/app.json`; `packages/core/src/version.test.ts` fails on drift, CI's `version` job fails a PR below the latest `v*` tag (equal means no new release), and `release.yml` tags and releases a new version after merge. `MIN_APP_VERSION` is separate and moves only for an API break.
- Exported functions carry a JSDoc block saying why the code is shaped this way, citing the governing `AGENTS.md` section. Comments explain reasons, not mechanics.
- A comment that cites `prompts/<name>.md at v0.0.105` names a plan that scope M1 cleared from `prompts/`; read it with `git show v0.0.105:prompts/<name>.md`. Never edit an applied migration to update a citation.

## Context files

Each folder's `AGENTS.md` holds its files and rules; read it before changing code there.

- [packages/core/AGENTS.md](packages/core/AGENTS.md): `@bestats/core`, the pure rules both apps share, its purity rule, the design tokens and the design rules.
- [apps/mobile/AGENTS.md](apps/mobile/AGENTS.md): the Expo app, its session store, `/api/v1` client, NativeWind tokens, EAS builds and Agent Skills.
- `apps/mobile/src/features/<area>/AGENTS.md`: each app feature folder's own rules (account, auth, cards, catalog, library, people, search, titles, tracking); the layer map is in the Files section of `apps/mobile/AGENTS.md`.
- [app/AGENTS.md](apps/server/app/AGENTS.md): routes, the `/api/v1` conventions, `next.config.ts`, images, visitor region, the three pages and SEO.
- [lib/tracking/AGENTS.md](apps/server/lib/tracking/AGENTS.md): movie, episode, show and game state rules, library placement, Undo.
- [lib/auth/AGENTS.md](apps/server/lib/auth/AGENTS.md): the bearer boundary, auth errors and logs, account and username commands.
- [lib/tmdb/AGENTS.md](apps/server/lib/tmdb/AGENTS.md) and [lib/igdb/AGENTS.md](apps/server/lib/igdb/AGENTS.md): catalog modules, caching, errors, live checks.
- [supabase/AGENTS.md](supabase/AGENTS.md): schema, RLS, migrations, pgTAP.
- [docs/scope/scope.md](docs/scope/scope.md): the mobile first scope (M1 to M11) and its status. [docs/scope/social.md](docs/scope/social.md): the Social scope (S1 to S6, all done). [docs/deploy.md](docs/deploy.md): production runbook.
