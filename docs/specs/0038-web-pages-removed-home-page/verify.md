# Verify: web pages removed, simple home page · spec 0038 · updated 2026-12-01
_Steps derived from spec 0038 acceptance criteria and its Value sourcing table. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [x] Start the local stack (`orb start`, `pnpm exec supabase start`) and `pnpm dev:docker` → `/` answers 200 → AC-2
- [x] On `/` at 390px and 1280px: header icon and "BeStats", then the 96px icon, "BeStats" heading, the pitch "Track the movies, shows and games you watch and play.", two pills, then the footer, and nothing else → AC-2, AC-4
- [x] The pills read "App Store · Coming soon" and "Google Play · Coming soon"; Tab skips them (only the header link and footer links take focus) → AC-3
- [x] Set `STORE_LINKS` in `packages/core/src/store-links.ts` to two URLs locally (do not commit): each pill reads "App Store" or "Google Play" and links to its URL in the same tab with `rel="noopener"`; revert → AC-3
- [x] `/privacy` and `/terms` wear the same header and footer; the footer shows Privacy Policy, Terms of Service, the TMDB logo and `TMDB_ATTRIBUTION`, the IGDB credit → AC-4
- [x] `/privacy` and `/terms` mention no web sign in, no session cookies, no "browser with JavaScript and cookies", and say deletion happens in the app; Last updated reads 1 December 2026 → AC-10
- [x] `/shows`, `/movies/550`, `/sign-in`, `/account`, `/reset-password/app`, `/auth/callback`, `/showcase`, `/api/search` show "Page not found" with a home link, status 404 → AC-1, AC-4
- [x] In dev tools, no response on any page or `/api/v1` route carries a `Set-Cookie` starting `sb-` → AC-9
- [x] Page source of `/` loads no app chunk with a Client Component (only Next's runtime) and the background does not move on scroll → AC-5
- [x] Mobile app on the simulator against the local server: open a title, mark an episode, open Privacy and Terms from About → AC-11

## Commands
- [x] `pnpm build` → `/`, `/privacy`, `/terms`, `/_not-found`, `/robots.txt`, `/sitemap.xml`, `/opengraph-image` marked static (○), no proxy line → AC-1, AC-6, AC-9
- [x] `CONTEXT=production NEXT_PUBLIC_SITE_URL=https://bestats.example pnpm build && pnpm start`, then `curl /robots.txt` → allows `/`, disallows `/api/`, names the sitemap; `curl /sitemap.xml` → exactly the three page URLs → AC-7
- [x] Same with `VERCEL_ENV=production` instead of `CONTEXT` → same result; with neither → robots disallows everything, sitemap empty → AC-7
- [x] `curl -s localhost:3000/opengraph-image -o card.png` → the card shows "BeStats" and the new pitch → AC-12
- [x] `grep -rn "WEBSITE_OFF\|websiteOff\|403.html" apps/web --exclude-dir=node_modules` → nothing outside AGENTS.md files; `netlify.toml` holds only the `/api/*` rate limit rule → AC-8
- [x] `pnpm typecheck && pnpm lint && pnpm test && pnpm api:local` → all pass → AC-11, AC-13

## Acceptance-criteria coverage
- AC-1: build output, 404 step, `app/routes.test.ts` · AC-2: home page step · AC-3: pill steps, `components/store-pills.test.tsx` · AC-4: shell and footer steps, `app/layout.test.ts` · AC-5: source step, `app/no-client-components.test.ts` · AC-6: build step · AC-7: robots and sitemap commands, `app/robots.test.ts`, `app/sitemap.test.ts`, `lib/seo/site.test.ts` · AC-8: grep step, `deploy-config.test.ts` · AC-9: cookie step, `security-boundary.test.ts` · AC-10: legal step, page tests · AC-11: simulator step, `pnpm api:local` · AC-12: share card step · AC-13: checks command
