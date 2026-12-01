# 0038. Web pages removed, simple home page

**Date**: 2026-12-01
**Status**: Accepted

## Summary

BeStats is now a mobile app, so the website shrinks to the server the app talks to plus three small pages: a home page about the app, the Privacy Policy and the Terms (scope feature M2). Every other page, with its components, Server Actions (server functions a web form calls), auth forms, web only code, tests, the `next-*` skills and `scripts/perf`, goes in one cleanup. The "website off" system (a flag, a static 403 page and Netlify deny rules) goes too, because once nothing else exists there is nothing to hide. `/api/v1` and the mobile app keep working exactly as they do today.

Reasoning, options and the full removal inventory: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As someone who heard about BeStats, I want a calm page that says what the app is and where it will be, so I know what to look for.
- As an app user, I want the Privacy Policy and Terms that the app links to, so I can read them in a browser.
- As the owner, I want the server to hold only what the app needs, so every later cleanup (M3 to M5) moves less code and nothing web only can break.

**Acceptance criteria** (the contract):
- **AC-1**: The server serves exactly these paths: `/`, `/privacy`, `/terms`, every `/api/v1/*` route, `/.well-known/*` (the app link files, when `pnpm app-links` has written them), `/robots.txt`, `/sitemap.xml`, the Open Graph image route, `/favicon.ico` and the static files in `public/`. Any other path, including every old page (`/shows`, `/movies/550`, `/sign-in`, `/account`, `/reset-password/app`, `/auth/callback`, `/showcase`, `/api/search`), answers a real 404.
- **AC-2**: The home page shows, in this order: the app icon next to the "BeStats" wordmark, the pitch "Track the movies, shows and games you watch and play.", two store pills, then the shared footer. Nothing else.
- **AC-3**: The two store pills read "App Store · Coming soon" and "Google Play · Coming soon" and are not links while `STORE_LINKS` in `@bestats/core` is `null`. When `STORE_LINKS` holds the two URLs, each pill reads "App Store" or "Google Play" and links to its URL (opening in the same tab, `rel="noopener"`), with no other code change.
- **AC-4**: `/`, `/privacy` and `/terms` share one root layout: a slim header (the app icon and wordmark linking to `/`), the page, and a footer with links to `/privacy` and `/terms`, the TMDB logo and `TMDB_ATTRIBUTION`, the IGDB credit with `IGDB_ATTRIBUTION`, and the operator credit line from spec 0017 (kept by the owner on 2026-12-01). The styled 404 uses the same layout and shows "Page not found" with a link home.
- **AC-5**: None of the three pages, the layout or the 404 contains a Client Component (no `"use client"` module is reachable from them). Next.js's own runtime script is allowed. The page background is the static server rendered gradient and grain, without the motion layer.
- **AC-6**: All three pages and the 404 are static: the build reports them as prerendered (no request time data, no `instant = false`), and none of them reads cookies, headers or the visitor region.
- **AC-7**: On the production deployment `robots.txt` allows `/`, `/privacy` and `/terms`, disallows `/api/`, and names the sitemap; the sitemap lists exactly the three page URLs. On any other deployment (preview, local) `robots.txt` disallows everything and the sitemap is empty.
- **AC-8**: The "website off" system is gone: no `WEBSITE_OFF` env var (code, `.env.example`, docs), no `websiteOff()` or `WEBSITE_OFF_ALLOWED_PAGES`, no `public/403.html`, no 403 deny rules in `netlify.toml`. The `/api/*` rate limit rule in `netlify.toml` stays unchanged.
- **AC-9**: `proxy.ts` and its test are deleted, and no response from the server sets a Supabase session cookie.
- **AC-10**: `/privacy` and `/terms` describe BeStats as an app with an information website: account management and deletion happen in the app only, there is no web sign in, and no line mentions web session cookies or a browser with JavaScript and cookies as a requirement. `LEGAL_LAST_UPDATED` moves to the date the change ships. Every fact still comes from `packages/core/src/legal/`, and the legal boundary test passes.
- **AC-11**: The mobile app works against the changed server with no change of its own: every `/api/v1` route answers as before (`pnpm test` route tests and `pnpm api:local` pass), and the app's About screen opens `/privacy` and `/terms`.
- **AC-12**: Shared links show a card: `opengraph-image.tsx` is kept, prerendered, and its text uses the new pitch; the root metadata description is the new pitch.
- **AC-13**: Nothing web only is left behind: the removed pages' components, Server Actions, auth forms, `lib/` modules with no remaining importer, their tests, the `next-*` skills in `.agents/skills/` (and their `skills-lock.json` entries and `.claude/skills/` links), `scripts/perf/` and its `perf:*` scripts, and every dependency no remaining file imports. `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass.

## Decision

**Chosen option**: Option 1: Remove directly, in one feature branch, with a minimal static App Router shell.

Delete everything the three pages and `/api/v1` don't import, keep the Next.js App Router for the three pages, and render them as plain Server Components inside one slim root layout.

**Implementation skills**: `vitest` (`.agents/skills/vitest/`) for the trimmed and new tests. The `next-*` skills are deleted by this feature, so read `apps/web/node_modules/next/dist/docs/` for any App Router question instead.

## Feature design

**Data model sketch**: no schema change. One new constant in core:

```ts
// packages/core/src/store-links.ts
export type StoreLinks = { appStore: string; googlePlay: string };
/** null until the store release (scope Deferred, "Mobile store release"). */
export const STORE_LINKS: StoreLinks | null = null;
```

Both URLs are set together or not at all, so the page never shows one live badge and one "coming soon".

**Page layout** (no precedent, shown here for approval; phone first, centered column, max width about 36rem):

```
┌──────────────────────────────────────┐
│ [icon] BeStats                        │  slim header, links to /
│                                      │
│              [ icon 96px ]           │
│                BeStats               │  h1, Inter ExtraBold
│ Track the movies, shows and games    │  pitch, muted text
│ you watch and play.                  │
│                                      │
│ ( App Store · Coming soon )          │  glass pills, 44px tall,
│ ( Google Play · Coming soon )        │  side by side from sm up
│                                      │
│ Privacy · Terms                      │  footer (shared)
│ [TMDB logo] TMDB_ATTRIBUTION         │
│ IGDB_ATTRIBUTION                     │
└──────────────────────────────────────┘
```

The header on `/` shows only the small wordmark link (the hero repeats it larger). Pills reuse `GlassPill` (`components/glass-pill.tsx`); a "coming soon" pill is a `<span>` with `aria-disabled` styling, not a disabled button, so it is not focusable and screen readers read its text. Live pills are `<a>` elements with a visible focus ring.

**Component inventory**:

| Component | Status |
|---|---|
| `app/layout.tsx` | trimmed: drops `Navbar`, `AccountSlot`, `Toaster`, `Suspense`; keeps Inter, metadata, `PageBackground` |
| `app/page.tsx` | new, the home page |
| `components/layout/site-header.tsx` | new, slim header (replaces `navbar.tsx` and `brand-link.tsx` if `brand-link` doesn't fit as is) |
| `components/layout/site-footer.tsx` | trimmed: legal links, both attributions and the spec 0017 credit line; drops `IconKey` |
| `components/layout/page-background.tsx` | kept without `page-background-motion.tsx` |
| `components/store-pills.tsx` | new, reads `STORE_LINKS` |
| `components/glass-pill.tsx`, `components/legal/legal-document.tsx` | kept |
| `app/not-found.tsx` | trimmed to "Page not found" plus a home link |
| `public/app-icon.png` | new, copied from `apps/mobile/assets/images/icon.png` |

**API surface**: no new endpoint. Removed: every page route, every Server Action module, `/api/search`, `/auth/callback`, `proxy.ts`. Kept unchanged: every `/api/v1` route, `next.config.ts` `headers()` for `.well-known`. Every entry in `redirects()` is removed (`/` to `/shows`, the `/shows?page` and `/movies?page` redirects, `legacyLibraryRedirects()`, `/check-email`, and the `getAuthEmailDelivery` import), because each points at a deleted page and AC-1 wants those paths to answer 404; `next.config.test.ts` is rewritten to cover only the `.well-known` headers, the images settings that remain and `cacheComponents`.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Home page, header | app icon | `public/app-icon.png`, copied once from the mobile app's `icon.png`, rendered as a plain `<img>` (not `next/image`, whose loader knows only the TMDB and IGDB hosts) with explicit width and height (96px on the hero, 28px in the header), an app icon corner radius (about 22%), and `alt=""` because the visible wordmark names it |
| Browser tab | favicon | `app/favicon.ico`, kept as is |
| Home page | wordmark | `SITE_NAME` in `lib/seo/metadata.ts` |
| Home page, metadata | pitch text | one constant `APP_PITCH` beside `SITE_NAME` in `lib/seo/metadata.ts`; the value is decided here |
| Store pills | live or coming soon, URLs | `STORE_LINKS` in `@bestats/core` |
| Footer | TMDB and IGDB text, home URLs, legal labels | `@bestats/core/legal/attribution` and `@bestats/core/legal/operator` (existing) |
| OG card | layout, colours, font, title | the current `opengraph-image.tsx` card unchanged except its tagline, which becomes `APP_PITCH`; `lib/seo/theme-tokens` stays for it |
| Legal pages | every legal fact | `packages/core/src/legal/operator.ts` and `attribution.ts` (existing), edited where a fact described the website |
| Legal pages | last updated date | `LEGAL_LAST_UPDATED` set to the date of the PR's final commit (before the version bump) |
| robots, sitemap | site origin | `siteUrl()` in `lib/seo/site.ts` (existing) |
| robots, sitemap (read at build time, both are prerendered) | "is this production" | `isIndexableDeployment()`, changed to accept Vercel's `VERCEL_ENV === "production"` or Netlify's `CONTEXT === "production"` (Netlify is the primary host; M4 later drops the Vercel half) |

**Key invariants**:
- The page shows only real facts: no ratings, user counts, screenshots or store links before they exist.
- `STORE_LINKS` is the only switch for the badges; no env var, no flag.
- No Client Component reachable from `app/layout.tsx`, `app/page.tsx`, `app/privacy`, `app/terms`, `app/not-found.tsx` (checked by a test that walks their imports for `"use client"`).
- Catalog data is never fetched by the three pages.

**Security model**: the three pages are public and static. No page reads a session, so no cookie is set and no private data can reach a shared cache. `/api/v1` keeps its bearer check and RLS unchanged. `security-boundary.test.ts` and `lib/legal/boundary.test.ts` stay and must pass (adjust their file scans only where they name deleted paths). A new assertion (in `security-boundary.test.ts`) fails when any kept module imports `@supabase/ssr` or `lib/supabase/server`, so the cookie path cannot come back. Removing the cookie session path (proxy, `@supabase/ssr` server client, auth forms) shrinks the attack surface; the bearer client `lib/supabase/bearer.ts` stays.

**Configuration required**:
- Removed: `WEBSITE_OFF` (from `.env.example`, Netlify site settings note in `docs/deploy.md`). The owner removes the value from the Netlify dashboard after the deploy; leaving it set does nothing.
- No new env var.

**Critical test scenarios**:
- Happy path: `/` renders icon, wordmark, pitch, two "Coming soon" pills and the footer, verifies **AC-2**, **AC-3**, **AC-4**
- Badge switch: a test renders the pills with mocked `STORE_LINKS` URLs and finds two links with those `href`s, verifies **AC-3**
- Removed routes: a test lists every route file under `app/` (`page.tsx`, `route.ts`, and the metadata routes `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `favicon.ico`, `not-found.tsx`) against an explicit allow list and fails on anything else, so a new route has to be added on purpose; a runtime check requests `/shows`, `/sign-in`, `/reset-password/app`, `/api/search` and gets 404, verifies **AC-1**
- No client code: the import walk test above, verifies **AC-5**
- Static: `pnpm build` output lists `/`, `/privacy`, `/terms` as static, verifies **AC-6**
- robots and sitemap: unit tests for production (Vercel and Netlify signals) and non production, verifies **AC-7**
- Website off gone: `deploy-config.test.ts` rewritten (it imports `WEBSITE_OFF_ALLOWED_PAGES` from `proxy.ts` today): it keeps its `supabase/config.toml` and `vercel.json` checks and asserts that the `/api/*` rate limit rule is the only `[[redirects]]` entry in `netlify.toml`, verifies **AC-8**
- Mobile unchanged: `pnpm test` route tests and `pnpm api:local` against the local stack, then the app on the simulator opens a title and the About links, verifies **AC-11**

## Build plan

Tracer Bullet: the first slice stands up the new end to end shape (new home page live, old home redirect gone), and every later slice deletes one layer while the server keeps building and the app keeps working. Each numbered task is one small conventional commit that builds.

1. Add `STORE_LINKS` to `packages/core` with its test, `APP_PITCH` beside `SITE_NAME`, `public/app-icon.png`, `components/store-pills.tsx`, and `app/page.tsx`; remove the `/` to `/shows` redirect. satisfies **AC-2**, **AC-3**
2. Cut the cookie dependency out of the API path first: move `requestTodayUtc` (today `lib/tracking/episode-state.ts`, which imports `lib/supabase/server` and `lib/auth/user`) into a module with no cookie or session import, and point `lib/catalog-list-read.ts` at it. Do the same for any other `/api/v1` path the import walk in task 6 finds reaching `lib/supabase/server`, `lib/auth/user` or `next/cache` `refresh` (`lib/tracking/write.ts` and `movie-state.ts` are known suspects). satisfies **AC-9**, **AC-11**
3. Delete every page route outside the allowed set (catalog, title, library, search, account, `(auth)` including `/reset-password/app`, `/auth/callback`, `/showcase`, `/api/search`) with their Server Actions and tests, remove every `redirects()` entry and rewrite `next.config.test.ts`; add the allowed routes test. satisfies **AC-1**
4. Slim the root layout: new `site-header.tsx`, trimmed `site-footer.tsx`, static `page-background.tsx` without motion, trimmed `not-found.tsx`; drop navbar, account slot and toaster; add the no Client Component import walk test (it checks `legal-document.tsx` and `glass-pill.tsx` too). Coming after task 3, no commit ever renders an old page without its shell. satisfies **AC-4**, **AC-5**
5. Delete `proxy.ts`, `proxy.test.ts`, the website off system (`websiteOff`, `WEBSITE_OFF_ALLOWED_PAGES`, `public/403.html`, the 403 rules in `netlify.toml`, `.env.example` entry) and rewrite `deploy-config.test.ts` as described in the test scenarios. satisfies **AC-8**, **AC-9**
6. Build the keep set with a transitive import walk from `app/api/v1/**`, `lib/api/**` and the kept pages (not from the candidates list in rationale.md), then delete every component and `lib/` module outside it, with its tests. Tests with a fixed verdict: delete `private-actions-boundary.test.ts`, `lib/supabase/cookie-boundary.test.ts`, `cookie-options.test.ts`, `layout-purity.test.ts` and `app/layout.test.ts` where they only cover the old shell (rewrite `layout.test.ts` for the slim shell); decide keep or delete per the walk for `vitest.smoke.test.tsx`, `workspace-files.test.ts`, `lib/region*.test.ts`, `landing-metadata.test.ts`, `lib/perf/perf-recipe.test.ts`, `perf-script-lib.test.ts`, `glass-contrast.test.ts` and `page-background-contrast.test.ts` (rewrite the last two if they reference the motion layer). Delete `lib/images` and the `images` config only if the walk finds no importer. Then remove dependencies with no importer left; `@supabase/ssr` goes only if the walk proves it unused. Add the `@supabase/ssr` guard to `security-boundary.test.ts`. satisfies **AC-9**, **AC-13**
7. Rewrite `robots.ts` and `sitemap.ts` to the three page rule and widen `isIndexableDeployment()` to Netlify's `CONTEXT`; rewrite `site.test.ts` for the `CONTEXT` case; fix the `VERCEL_ENV` lines in `.env.example` and `docs/deploy.md` (including "don't set VERCEL_ENV"); trim `lib/seo` to what is used (keep `theme-tokens`); change only the tagline in `opengraph-image.tsx` and the root description to `APP_PITCH`. satisfies **AC-7**, **AC-12**
8. Reword `/privacy` and `/terms` for app only, editing the facts in `packages/core/src/legal/operator.ts` (and `PROCESSORS` wording) where they described the website; set `LEGAL_LAST_UPDATED` to the PR's final commit date; update `docs/store-privacy-labels.md` if any answer mentions web sign in; run the core and mobile tests, since the app's About screen reads the same facts. satisfies **AC-10**, **AC-11**
9. Delete the `next-*` skills (folders, `.claude/skills/` links, `skills-lock.json` entries), `scripts/perf/`, the `perf:api`, `perf:seed` and `perf:bundle` scripts, the `tsc -p scripts/perf` part of the root `typecheck`, any perf step in `.github/workflows/` and `scripts/api-local.sh`, and `perf-route-map.test.ts`; keep `upstream-calls.test.ts`, `perf:ceilings` and the `Server-Timing` header in `withV1`, since they guard the API; update `docs/deploy.md` sections 5 and 13 (website off gone). satisfies **AC-13**
10. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` (confirm the three pages and the 404 are static), `pnpm api:local`, then a local runtime check (`pnpm dev:docker`, request the kept and removed paths) and the app on the simulator. satisfies **AC-1**, **AC-6**, **AC-11**, **AC-13**

## Migration plan

**Strategy**: big bang inside one PR (safe here: nothing is released, production serves only its developer, and no web page is reachable in production today).
**Phases**:
1. Merge the PR; Netlify deploys it. `/` stops answering 403 and shows the home page.
2. The owner removes `WEBSITE_OFF` from the Netlify site settings (optional, it is ignored).
**Rollback**: revert the merge commit; Netlify redeploys the old build, including the website off rules.
**Risks**: a `lib/` module that `/api/v1` imports indirectly gets deleted (task 2 cuts the known cookie chain first, task 6 uses an import walk, and typecheck, build and the route tests catch the rest); the `Server-Timing` counting lives in `withV1` and stays, so only the perf scripts go.

## Consequences

**Positive**:
- The server shrinks to the API plus three static pages: less to build, test and secure, and M3 to M5 move far less.
- No more cookie sessions on the web: one auth path (the bearer token) to reason about.
- The home page costs no compute per visit and can be indexed, so the app's name finds something real.

**Negative / tradeoffs**:
- A password reset link opened in a browser (not on the phone with the app) now lands on the plain "Page not found" 404 instead of an "open it on your phone" page, until the app link files exist and the link opens the app. Accepted: the 404 gets no reset specific text.
- The web loses its fallback role: if the app breaks, there is no web way to see your library.
- `AGENTS.md` and several nested `AGENTS.md` files describe things that no longer exist until `/sync` runs (and M5 removes the web only ones).
- The runtime check in `AGENTS.md` section 13 names `next-dev-loop`, which this feature deletes.

**Neutral**:
- `/auth/callback` goes, but the Supabase redirect allow list still names it; M4 rewrites those URLs.
- The Vercel firewall "website off" rule lives in the Vercel dashboard; M4 shuts the Vercel project down, so it is left alone here.

## Follow-up

- [ ] After merge, run `/sync`: root `AGENTS.md` (section 1, section 3, section 13's runtime check, "Commands and repo facts" on `proxy.ts` and website off), and the nested `app/`, `components/`, `lib/auth/`, `lib/catalog/`, `lib/seo/` and `scripts/perf/` `AGENTS.md` files.
- [ ] Update the `website-off-mobile-only` memory: the website off system is gone, `/` is a live home page.
- [ ] M4: remove `/auth/callback` from `additional_redirect_urls` and point `site_url` at the Netlify domain.
- [ ] At the store release: fill `STORE_LINKS` and swap the pills for the official App Store and Google Play badge art, following each store's badge rules.

## Rationale

Reasoning, options and the removal inventory: see [rationale.md](rationale.md).
