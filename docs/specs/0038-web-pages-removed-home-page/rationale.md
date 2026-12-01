# 0038. Web pages removed, simple home page: rationale

## Context

On 2026-12-01 BeStats turned mobile first ([docs/scope/scope.md](../../scope/scope.md), feature M2). The Expo app is the product and reaches everything through `/api/v1`. The Next.js app in `apps/web` still carries a full website: catalog, title, library, search, account and auth pages, about 150 components, Server Actions, a cookie session proxy, and a "website off" system that has answered 403 to every page in production since 2026-11-21. Nobody uses those pages, yet every later cleanup (tokens in core, one host, the `apps/server` rename) would have to move, build and keep them passing.

The forces: nothing is released and production serves only its developer, so there is no compatibility or redirect duty. The app must keep working unchanged, so whatever `/api/v1` imports (tracking and auth commands in `lib/`, the TMDB and IGDB modules, the bearer client, `lib/perf/upstream-count`) must survive even when its web caller goes. The privacy policy is a legal document and must stay true. The app's About screen links to `/privacy` and `/terms` on the API's origin, so those two pages must stay at those paths.

The home page has no precedent in the shipped UI: it is the first page that is about the app rather than part of it. It must show only real facts (AGENTS.md section 3 and 14), and the store listings do not exist yet.

Without a decision, the web stays as dead weight that every later feature drags along, and the policy keeps describing a website sign in that nobody can reach.

## Options considered

### Option 1: Remove directly, in one PR, keep a minimal App Router shell

Delete every page, component and module the three pages and `/api/v1` don't need, in small commits inside one PR. Keep Next.js and the App Router for the three pages, rendered as static Server Components in one slim layout.

**Pros**:
- One clean end state; M3 to M5 start from a small server.
- The legal pages keep their current code and core facts; the home page reuses the glass tokens, Inter and `GlassPill`.
- Reverting is one merge revert.

**Cons**:
- A large diff; a module `/api/v1` needs indirectly could be deleted by mistake (typecheck, build and the route tests catch it).
- Next.js still ships its small runtime script to the pages.

### Option 2: Strangler, hide first and delete later

Keep the website off system, add the home page, and delete the old pages feature by feature over several PRs.

**Pros**:
- Smaller PRs, each easy to review.

**Cons**:
- The old pages, tests and proxy keep costing build time and attention through M3 to M5, which is exactly what the scope wants to avoid.
- The strangler pattern protects live users; there are none here.

### Option 3: Plain static HTML for the three pages

Serve `/`, `/privacy` and `/terms` as hand written HTML files in `public/`, and keep Next.js only for `/api/v1`.

**Pros**:
- Truly zero scripts on the pages.

**Cons**:
- The legal pages would have to copy facts out of `packages/core/src/legal/` by hand, breaking the one source rule the legal boundary test enforces.
- Styling by hand outside Tailwind and the tokens; M3's token work would have nothing to feed.

## Rationale

Option 1 fits the actual situation: no users to protect, a scope that wants the smallest server before M3 to M5, and a legal source of truth in core that Option 3 would break. The strangler instinct in Option 2 is right for live systems, but its cost here is weeks of dragging dead code through three more cleanups for no safety gain; a single merge revert is a complete rollback. Option 3's zero script benefit is cosmetic once "no Client Components" already keeps the pages fully static and prerendered.

The page itself follows your choices: exactly the scope's elements, the existing glass look, own text pills (the official store badges may only link to a live listing, so they arrive at release), the app icon so the page matches the home screen, and indexing turned on because three static pages cost nothing and the app's name should find something real.

The decisions settled here without a question (recommend items):
- **Delete `proxy.ts` entirely** rather than trimming it: its three jobs (cookie session refresh, page ID 404s, website off) all disappear with the pages. Runner up: keep a stub matcher; it would only add a function hop.
- **`isIndexableDeployment()` accepts Netlify's `CONTEXT === "production"`** besides `VERCEL_ENV`, because Netlify is the primary host and today's check would leave robots and the sitemap off there. Runner up: a new env flag; one more setting to forget.
- **`STORE_LINKS` is one nullable object, not two nullable strings**, so the page can never show one live store and one "coming soon". Runner up: two fields; allows a half state nobody wants.
- **The pitch lives in `APP_PITCH` in `lib/seo/metadata.ts`**, beside `SITE_NAME`, so the page, the metadata and the share card read the same words. Runner up: core; the mobile app has no use for it yet.
- **`upstream-calls.test.ts` and `perf:ceilings` stay** (they guard how many upstream calls each `/api/v1` route makes), while `scripts/perf/`, `perf:api`, `perf:seed`, `perf:bundle`, the perf route map test and the `tsc -p scripts/perf` part of the root `typecheck` go. Runner up: delete all perf pieces; that would drop a real API regression guard.

## Removal inventory

A map for the build, not a contract: each item is deleted only once nothing kept imports it. Kept items are listed so they are not deleted by mistake.

**Routes deleted** (`apps/web/app/`): `(auth)/` (sign in, sign up, check email, forgot and reset password, `reset-password/app`, the auth actions), `account/`, `auth/callback/`, `api/search/`, `coming-soon/`, `finished/`, `games/`, `movies/`, `playing/`, `search/`, `showcase/`, `shows/`, `up-next/`, `upcoming/`, `want-to-play/`, `watched/`, `watchlist/`, and the route level tests that only cover them (`catalog-lists.test.ts`, `title-pages.test.ts`, `layout-purity.test.ts` if it only checks the old shell).

**Routes kept**: `layout.tsx`, `page.tsx` (new), `not-found.tsx`, `privacy/`, `terms/`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `favicon.ico`, `globals.css`, `api/v1/**` (except `perf-route-map.test.ts`), and the contrast tests that still apply to the kept tokens and background.

**Components**: deleted `auth/`, `catalog/`, `game/`, `library/`, `movie/`, `search/`, `show/`, `tracking/`, most of `layout/` (navbar, account slot, avatar, library nav, media type tabs, mobile menu, page media type, icon key, motion layer), `poster-card`, `poster-grid`, `pagination-links`, `rating-badges`, `retry-link`, `local-date-time`, `skeleton`, `state-panel`, and the `ui/` primitives nothing kept uses. Kept: `glass-pill`, `legal/`, `layout/site-footer`, `layout/page-background`, `layout/brand-link` if the header reuses it, and the TMDB and IGDB logo hash tests.

**lib**: kept whatever `/api/v1` or a kept page imports: `api/`, `auth/commands`, `auth/log`, `catalog-list-read`, `catalog-errors`, `igdb/`, `tmdb/`, `region`, `search/`, `supabase/bearer`, `tracking/` commands and lists, `perf/upstream-count`, `env`, `seo/` (trimmed to site, metadata, sitemap, theme tokens if the OG card uses them), `images/` only if a kept page uses `next/image`. The import walk in build task 6 decides, not this list: for example, `lib/catalog-list-read.ts` reaches `lib/supabase/server` and `lib/auth/user` through `requestTodayUtc` until build task 2 moves it. Candidates to delete once unimported: `supabase/server` and `supabase/client` cookie clients, `auth/user`, `auth/profile`, `landing-metadata`, `motion/`, `color/`, `seo/json-ld`, `seo/crawl`, `catalog/` link builders used only by pages.

**Elsewhere**: `public/403.html`; the 403 deny rules in `netlify.toml`; `WEBSITE_OFF` in `.env.example` and `lib/env.ts`; `proxy.ts` and `proxy.test.ts`; `.agents/skills/next-cache-components-adoption`, `next-cache-components-optimizer`, `next-dev-loop`, `next-partial-prefetching-adoption`, `next-partial-prefetching-optimizer` with their `.claude/skills/` links and `skills-lock.json` entries; `scripts/perf/` and the perf scripts named above; dependencies left with no importer (likely `@supabase/ssr`, `sonner`, the Radix and shadcn packages behind the deleted `ui/` primitives, motion libraries).

**Docs touched in this feature**: `docs/deploy.md` sections 5 and 13 (website off gone), `/privacy`, `/terms`, `LEGAL_LAST_UPDATED`, and `docs/store-privacy-labels.md` if it mentions web sign in. The `AGENTS.md` files are left to `/sync`.
