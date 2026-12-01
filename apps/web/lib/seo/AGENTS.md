# lib/seo

How BeStats presents itself to search engines and link previews. Governed by [spec 0016](../../../../docs/specs/0016-seo-metadata-and-sitemap/index.md) and, since the site shrank to three pages, [spec 0038](../../../../docs/specs/0038-web-pages-removed-home-page/index.md).

## Files

- `site.ts`: `siteUrl()` (the http(s) origin from `NEXT_PUBLIC_SITE_URL`, or null), `absoluteUrl()` (that origin plus a path, or null) and `isIndexableDeployment()` (true only on a production deployment, Vercel's `VERCEL_ENV=production` or Netlify's `CONTEXT=production`, with a valid site URL).
- `metadata.ts`: `SITE_NAME`, `APP_PITCH` (the one pitch line the home page, the root description and the share card use), `siteCardUrl()`, `shareMetadata()` for the Open Graph and X fields every page shares (always `website` with the site card), and `pageMetadata()`, the title, canonical and share fields of `/privacy` and `/terms`.
- `theme-tokens.ts`: `rootTokens()`, which reads colours from the `:root` block of `app/globals.css` for `app/opengraph-image.tsx`.
- The routes that use them: `app/robots.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx`.

## Rules

- This folder is pure: no `server-only`, no runtime TMDB or IGDB import, so tests import these modules directly.
- No SEO surface reads cookies, headers or the session, or imports `lib/supabase/`. `request-scope.test.ts` greps for this.
- `siteUrl()` reads only its one variable, not `getPublicEnv()`, so a missing Supabase key never switches SEO off. It never throws.
- Build every URL (canonical, `og:url`, share image, sitemap entry) as an absolute string from `siteUrl()`. When it is null, leave the field out. Never rely on `metadataBase` to resolve a relative path, because that fails the build without a site URL.
- A page that sets `openGraph` sets `openGraph.images` explicitly, because Next merges metadata shallowly and the page would otherwise lose the root site card.
- `/robots.txt`, `/sitemap.xml` and `/opengraph-image` are prerendered, so `VERCEL_ENV`, `CONTEXT` and `NEXT_PUBLIC_SITE_URL` are read when `pnpm build` runs, not per request. On production robots allows `/`, disallows `/api/` and names the sitemap, which lists exactly `/`, `/privacy` and `/terms`; anywhere else robots disallows everything and the sitemap is empty. To check the indexable branch locally, build with `CONTEXT=production` (or `VERCEL_ENV=production`) and a site URL set.
- `app/opengraph-image.tsx` holds no colour literal (`design-tokens-boundary.test.ts`). It reads tokens from `globals.css` inside a cached scope, and a missing token fails the build.

_Drafted by /sync from the introducing change, worth a quick human pass._
