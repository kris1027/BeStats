# app

Routes, plus `next.config.ts` beside them. The `cacheComponents` basics are in root `AGENTS.md` "Commands and repo facts".

## Routing

- `turbopack.root` and `outputFileTracingRoot` in `next.config.ts` point at the workspace root, two folders up, so the build can resolve and ship files from `packages/*`.
- Since spec 0038 the server holds only `/`, `/privacy`, `/terms`, `/api/v1/*`, the metadata routes (`robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `favicon.ico`) and `not-found.tsx`. `routes.test.ts` lists them, so a new route fails the suite until it is added there on purpose. Every other path answers the styled 404 from `not-found.tsx`.
- The three pages and the 404 are static Server Components under one root layout (`layout.tsx`: `SiteHeader`, the page, `SiteFooter`). `no-client-components.test.ts` fails if any of them reaches a `"use client"` module, and none may read cookies, headers or the region.
- There is no `proxy.ts`, no `redirects()` and no session cookie on the web: `/api/v1` is the only signed in surface, by bearer token. `security-boundary.test.ts` fails if a kept module imports `@supabase/ssr`.
- `netlify.toml` holds one rule, the `/api/*` rate limit; `deploy-config.test.ts` checks it is the only `[[redirects]]` entry.

## /api/v1 (the mobile API)

- Every handler under `app/api/v1/` is exported as `export const GET = withV1({...})` from `lib/api/v1/with-v1.ts`; `with-v1.test.ts` fails on a handler that isn't (spec 0033, AC-4). `withV1` checks `X-BeStats-App-Version` (400 or 426; only `/config` sets `skipVersionCheck`), verifies the bearer token on `auth: "bearer"` routes, parses the path, query and body with the core schemas a route declares in `input` (a handler never parses its own; 400 before it runs), answers `{ error: { code, message } }`, sets `Cache-Control`, adds `Netlify-Vary: header=X-BeStats-App-Version` to every success of a public route that runs the version check (spec 0048: the CDN keeps one copy per app version, so a stored answer never reaches an app below the minimum; no route sets it, and no route sets `Netlify-Cache-ID`, which would keep answers past a deploy), and logs every failure through `logV1Failure` (`lib/api/v1/log.ts`) or, for a refused token, `logAuthEvent(AUTH_EVENT.bearer)`.
- Public routes pass their `s-maxage` value as `cache`; every `me` answer is `private, no-store`, and every error `no-store`. Handlers return `v1Ok` or `v1Fail` and never build a `Response` themselves. `v1Ok(null, 204)` answers with no body at all (`POST /me/account/delete`), which the app reads as `null`. A scan in `with-v1.test.ts` checks every route's `cache` against spec 0035, so a new route fails until it is listed there.
- `GET /me/profile/summary` answers the caller's six profile counts apart from `GET /me/profile`, so a failed count never takes the username down (spec 0045; `readProfileSummary` in [lib/auth/AGENTS.md](../lib/auth/AGENTS.md)).
- Follows (spec 0046): `GET /me/following`, `/me/followers`, `/me/follow-requests` and `/me/sent-requests` answer 50 people a page with a total, and `PUT` or `DELETE` on `/me/following/{userId}`, `/me/follow-requests/{userId}` and `DELETE /me/followers/{userId}` act. `lib/api/v1/follows.ts` holds what they share. A follow answers the state the database chose; nothing ever answers a time or that a request was declined. Refusals carry a `reason` from core's `FollowError`.
- Blocks (spec 0047): `GET /me/blocked` is one more of those lists, and `PUT` and `DELETE /me/blocked/{userId}` are safe to repeat. Someone who cannot be blocked gets the 404 a missing account gets; an unblock always answers ok, so it tells nothing apart. `blocks.local.ts` proves both sides against the local stack.
- Another person (spec 0044): `GET /profiles/{username}` looks up one exact username and `GET /profiles/{userId}/library` answers one of their library pages. Both sit under one folder, `profiles/[profile]/`, since Next.js allows one name per dynamic segment; each route parses `profile` with its own core schema. Both are bearer routes and `private, no-store`. A missing person, a block and an owner who has not chosen get the same 404, the lookup cap (`BS009`) is `rate_limited`, and logs never carry the username or the owner's ID. `profiles.local.ts` proves access against the local stack.
- A repeated query key reaches the schema as an array (search's `genre` and `platform`); any other schema expects a string, so a repeated key there answers 400.
- `withV1` also writes a `Server-Timing` header (`db` and `auth` call counts) on every answer. `upstream-calls.test.ts` holds each route's TMDB and IGDB call count under `upstream-ceilings.json`; `pnpm perf:ceilings` rewrites that file after a deliberate change.
- `pnpm api:local` (`scripts/api-local.sh`, suites in `app/api/v1/*.local.ts`) runs the real routes, bearer check and RLS against the local Supabase stack with both seeded users. It is opt in, not part of `pnpm test`; run it after changing a v1 route, and clean up every row it writes so `pnpm test:db` still passes after it.
- Request and response shapes live in `packages/core/src/api/v1/`; a route test parses each body with its core schema.
- A write route calls its command in `lib/tracking/commands/` ([lib/tracking/AGENTS.md](../lib/tracking/AGENTS.md)) and answers through `trackingAnswer` (`lib/api/v1/tracking.ts`, with `bearerDeps`): a refusal maps through the resource's core error table and carries the action's word as `reason`. A restore route takes `restoreBodySchema(kind)` and checks that the cleared state names the path's title (and season, on the season restore), else 400. Route tests share `app/api/v1/test-kit.ts` and keep their own `vi.mock` lines.

## .well-known

`public/.well-known/` holds the app link files, written only by `pnpm app-links` (never by hand); `next.config.ts` `headers()` serves both as `application/json`, reading their paths from `APP_LINK_FILE_PATHS` in `@bestats/core/links/app-links` like the script does, since Apple's file has no extension and would otherwise verify nothing.

## Images

No page uses `next/image`: the app icon and the TMDB and IGDB logos are plain `<img>` tags. The optimizer stays closed (no `remotePatterns`, empty `localPatterns`), so `/_next/image` fetches nothing for anyone. The mobile app sizes TMDB and IGDB URLs itself with `sizeImageUrl` from `@bestats/core/images/image-url`.

## Visitor region

The title extras routes (`/api/v1/{movies,shows}/[id]/extras`) read the country with `regionFromHeaders(request.headers)` in `lib/region.ts` (Netlify's `x-country`, `US` fallback). Their answer is then `private`, never shared cached. Never store, log or send the region to TMDB.

## Rate limit

On Netlify, the only host, one code rule in `netlify.toml` limits all of `/api/*` ([docs/deploy.md](../../../docs/deploy.md), section 5).

## The three pages

`/`, `/privacy`, `/terms` and the 404 point people at the app. They follow the design rules in [packages/core/AGENTS.md](../../../packages/core/AGENTS.md) and the shipped look; they are not where new UI happens.

- Every component in `components/` is a Server Component (`no-client-components.test.ts`); adding a Client Component is a decision, not a convenience.
- The web paints one plate, `glass-plate`, through its one glass surface `GlassPill` (`components/glass-pill.tsx`). A new surface over artwork brings back a `plate-solid` utility and lists any gradient it needs in `WEB_GRADIENTS` (`packages/core/scripts/tokens.ts`). `app/globals.css` keeps only web behaviour (the font, transparency fallbacks, `@utility` definitions, the base layer); the values come from `tokens.generated.css`.
- Focus is a 2px outline at 2px offset on `:focus-visible`, from `--color-ring` in the base layer. Touch targets are 44px at every width, with no exception.
- `layout/site-footer.tsx` (prompts/web-footer-refresh.md) reads no request state or clock and carries no email address or year: the brand and the legal links as glass pills, the TMDB (`TMDB_ATTRIBUTION`) and IGDB (`IGDB_ATTRIBUTION`) credits on two flat `bg-grouped` cards, a hairline, then `COPYRIGHT_LINE` and the credit, all from `packages/core/src/legal/`. `layout/page-background.tsx` is the static background; `page-background-contrast.test.ts` holds muted text at 4.5:1 over its brightest pixel.
- `store-pills.tsx` reads `STORE_LINKS` from `@bestats/core/store-links`: "Coming soon" while it is `null`, links once it holds both URLs. It is the only switch.
- Images are plain `<img>` tags with explicit width and height; never a placeholder image or placeholder metadata. Legal text links use `LEGAL_LINK_CLASS` from `components/legal/`.

## SEO

`lib/seo/site.ts` (`siteUrl()`, `absoluteUrl()`, `isIndexableDeployment()`) and `lib/seo/metadata.ts` (`SITE_NAME`, `APP_PITCH`, `shareMetadata()`, `pageMetadata()`) feed `robots.ts`, `sitemap.ts` and `opengraph-image.tsx` (specs [0016](../../../docs/specs/0016-seo-metadata-and-sitemap/index.md) and [0038](../../../docs/specs/0038-web-pages-removed-home-page/index.md)).

- `lib/seo/` is pure: no `server-only`, no catalog import, no cookies, headers, session or `lib/supabase/` (`request-scope.test.ts`). `siteUrl()` reads only `NEXT_PUBLIC_SITE_URL`, never throws, and is null when unset.
- Build every URL (canonical, `og:url`, share image, sitemap entry) as an absolute string from `siteUrl()`, and leave the field out when it is null; never rely on `metadataBase`. A page that sets `openGraph` sets `openGraph.images` too, since Next merges metadata shallowly.
- Robots, the sitemap and the share card are prerendered, so `CONTEXT` and `NEXT_PUBLIC_SITE_URL` are read at build time. On production (`CONTEXT=production`) robots allows `/`, disallows `/api/` and names a sitemap of exactly `/`, `/privacy` and `/terms`; anywhere else robots disallows everything and the sitemap is empty. The share card reads its colours from `TOKENS`.
