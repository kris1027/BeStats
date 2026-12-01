# app

Routes, plus `next.config.ts` beside them. The `cacheComponents` basics are in root `AGENTS.md` "Commands and repo facts".

## Routing

- `turbopack.root` and `outputFileTracingRoot` in `next.config.ts` point at the workspace root, two folders up, so the build can resolve and ship files from `packages/*`.
- Since spec 0038 the server holds only `/`, `/privacy`, `/terms`, `/api/v1/*`, the metadata routes (`robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `favicon.ico`) and `not-found.tsx`. `routes.test.ts` lists them, so a new route fails the suite until it is added there on purpose. Every other path answers the styled 404 from `not-found.tsx`.
- The three pages and the 404 are static Server Components under one root layout (`layout.tsx`: `SiteHeader`, the page, `SiteFooter`). `no-client-components.test.ts` fails if any of them reaches a `"use client"` module, and none may read cookies, headers or the region.
- There is no `proxy.ts`, no `redirects()` and no session cookie on the web: `/api/v1` is the only signed in surface, by bearer token. `security-boundary.test.ts` fails if a kept module imports `@supabase/ssr`.
- `netlify.toml` holds one rule, the `/api/*` rate limit; `deploy-config.test.ts` checks it is the only `[[redirects]]` entry.

## /api/v1 (the mobile API)

- Every handler under `app/api/v1/` is exported as `export const GET = withV1({...})` from `lib/api/v1/with-v1.ts`; `with-v1.test.ts` fails on a handler that isn't (spec 0033, AC-4). `withV1` checks `X-BeStats-App-Version` (400 or 426; only `/config` sets `skipVersionCheck`), verifies the bearer token on `auth: "bearer"` routes, parses the path, query and body with the core schemas a route declares in `input` (a handler never parses its own; 400 before it runs), answers `{ error: { code, message } }`, sets `Cache-Control`, and logs every failure through `logV1Failure` (`lib/api/v1/log.ts`) or, for a refused token, `logAuthEvent(AUTH_EVENT.bearer)`.
- Public routes pass their `s-maxage` value as `cache`; every `me` answer is `private, no-store`, and every error `no-store`. Handlers return `v1Ok` or `v1Fail` and never build a `Response` themselves. `v1Ok(null, 204)` answers with no body at all (`POST /me/account/delete`), which the app reads as `null`. A scan in `with-v1.test.ts` checks every route's `cache` against spec 0035, so a new route fails until it is listed there.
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

The title extras routes (`/api/v1/{movies,shows}/[id]/extras`) read the country with `regionFromHeaders(request.headers)` in `lib/region.ts` (Vercel's `x-vercel-ip-country`, else Netlify's `x-country`, `US` fallback). Their answer is then `private`, never shared cached. Never store, log or send the region to TMDB.

## Rate limit

On Netlify one code rule in `netlify.toml` limits all of `/api/*`. The Vercel Firewall rule is recorded only in [docs/deploy.md](../../../docs/deploy.md).
