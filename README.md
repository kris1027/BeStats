<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/bestats-logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/brand/bestats-logo-light.svg">
    <img src="docs/brand/bestats-logo-light.svg" alt="BeStats" width="280">
  </picture>
</h1>

<p align="center">
  <strong>Track every show, movie and game you watch and play: episodes, ratings and what's next.</strong>
</p>

<p align="center">
  <a href="https://github.com/kris1027/BeStats/actions/workflows/checks.yml"><img src="https://img.shields.io/github/actions/workflow/status/kris1027/BeStats/checks.yml?branch=main&style=flat-square&label=checks&labelColor=000000" alt="Checks"></a>
  <a href="https://github.com/kris1027/BeStats/releases/latest"><img src="https://img.shields.io/github/v/release/kris1027/BeStats?style=flat-square&label=release&labelColor=000000&color=333333" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Expo-SDK%2058-333333?style=flat-square&logo=expo&logoColor=white&labelColor=000000" alt="Expo SDK 58">
  <img src="https://img.shields.io/badge/Next.js-16-333333?style=flat-square&logo=nextdotjs&logoColor=white&labelColor=000000" alt="Next.js 16">
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-333333?style=flat-square&logo=supabase&logoColor=white&labelColor=000000" alt="Supabase">
  <img src="https://img.shields.io/badge/TypeScript-strict-333333?style=flat-square&logo=typescript&logoColor=white&labelColor=000000" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/iOS-333333?style=flat-square&logo=apple&logoColor=white&labelColor=000000" alt="Platform: iOS">
  <img src="https://img.shields.io/badge/Android-333333?style=flat-square&logo=android&logoColor=white&labelColor=000000" alt="Platform: Android">
</p>

<p align="center">
  <img src="docs/screenshots/mobile-library-shows.jpg" alt="Library Up next page with tracked shows and the next episode of each" width="250">
  <img src="docs/screenshots/mobile-show-page.jpg" alt="Severance title screen with the TMDB rating, a calculated personal rating of 8.6, Tracking on and S02E07 up next" width="250">
  <img src="docs/screenshots/mobile-profile-page.jpg" alt="A followed person's public profile with counts and the shows in their library" width="250">
</p>

BeStats is a tracker for TV shows, movies and games, inspired by TV Time, as an iOS and Android app backed by a small server. Browse and search the catalog, keep a list of what you plan to watch or play, mark movies and episodes watched, and rate what you finish. Follow friends to see what they watch, play and rate, and decide who sees yours. It tracks what you watch and play; it never streams anything.

- **The app** ([apps/mobile/](apps/mobile/)): one Expo app for iOS and Android that reads the catalog and your data through the server's API.
- **The server** ([apps/server/](apps/server/)): Next.js on Netlify, which answers the app's API and serves three small web pages.

TMDB supplies movie and TV metadata, IGDB supplies game metadata, and Supabase stores accounts and your tracking data. The stack and product rules live in [AGENTS.md](AGENTS.md); installed versions live in each `package.json`.

> [!NOTE]
> BeStats is a mobile app. Its server answers the app's API (`/api/v1`) and serves three small pages: a home page about the app, `/privacy` and `/terms`.

## What it does

| Shows | Movies | Games |
| --- | --- | --- |
| Mark single episodes or whole seasons watched, only episodes that already aired. | Plan a movie, or mark it watched once it is out. | Set Want to play, Playing or Finished by hand. |
| Rate episodes from 1 to 10; season and show ratings are calculated from your episode scores. | Rate it from 1 to 10 after you watch it. | Rate a game once you play it. |
| Stop tracking a show and keep every mark and rating. | | |
| Library: Up next, Upcoming and Watched. | Library: Watchlist, Coming soon and Watched. | Library: Coming soon, Want to play, Playing and Finished. |

- **Catalog:** a home page of rows and paged lists (trending, popular, top rated and more) for each type, plus title pages with cast, seasons and episodes.
- **Search:** title search with genre, year and minimum community rating filters for all three types, plus a Platforms filter for games.
- **Library:** a SHOWS | MOVIES | GAMES switch. Shows and movies land on the right page by themselves, based on what you watched and what has aired; games follow the status you set.
- **Ratings:** every personal rating is kept apart from the TMDB or IGDB community rating, and labelled that way.
- **Accounts:** email and password sign in. Google sign in is not built yet.

### Profiles and following

- **Public or private:** you choose at sign up (Public is preselected) and can switch any time in Account. An older account stays hidden until its owner chooses.
- **What a profile shows:** your username, counts, ratings and library pages, to signed in people inside the app only. A private profile shows them only to approved followers; everyone else sees your username and follow counts. Switching to private keeps the followers you already have.
- **What it never shows:** when you watched something, or your marks and scores on single episodes. A show's card does show which episode comes next for you.
- **Finding people:** the People tab in Search finds one exact username. There are no suggestions and no partial matches.
- **Following:** instant on a public profile, by request on a private one. Account lists your requests, followers and following.
- **Blocking and reporting:** a block ends follows both ways and hides your profile from that person as if it did not exist. Report opens an email to the operator.

There is no activity feed, no comments and no web profile.

### Platforms

iOS and Android, from the same Expo code. Each platform draws its own native controls through `@expo/ui`: SwiftUI on iOS (Liquid Glass buttons, grouped forms, system sheets) and Material on Android (filled buttons, segmented buttons, dropdown menus, bottom sheets, Material Symbols tab icons). iOS has had the most testing so far; Android runs in the Android emulator. Most scores are drawn as rings: cyan for yours, and red to green for the community's. The app is dark only, set in Inter over a slowly drifting background, with large titles, long press menus on cards, swipe to mark episodes watched, haptics and a launch animation.

## Screenshots

The mobile app, captured on 2026-12-29 in the iOS Simulator with live TMDB and IGDB content. Every person, library and personal score belongs to an invented demo account on a local database, filled through the API. Catalog titles and community ratings change over time.

| Shows: Up next | Shows: Watched | Show page | Season page |
| --- | --- | --- | --- |
| ![Library Up next page with tracked shows and the next episode of each](docs/screenshots/mobile-library-shows.jpg) | ![Library Watched page with finished and caught up shows and their calculated show ratings](docs/screenshots/mobile-library-shows-watched.jpg) | ![Severance title screen with the TMDB rating, a calculated personal rating of 8.6, Tracking on and S02E07 up next](docs/screenshots/mobile-show-page.jpg) | ![Severance season 1 watched, with a season rating of 8.8 from 9 rated episodes](docs/screenshots/mobile-season-page.jpg) |

| Movies: Watched | Movie page | Games: Finished | Game page |
| --- | --- | --- | --- |
| ![Library Watched movies page with a personal score on each poster](docs/screenshots/mobile-library-movies.jpg) | ![Dune: Part Two marked Watched with a personal score of 9](docs/screenshots/mobile-movie-page.jpg) | ![Library Finished games page with a personal score on each poster](docs/screenshots/mobile-library-games.jpg) | ![Baldur's Gate III set to Finished with a personal score of 10](docs/screenshots/mobile-game-page.jpg) |

| Your profile | People search | Someone's profile | Follow requests |
| --- | --- | --- | --- |
| ![Account with your own profile card: private, follow counts and totals for movies, episodes, shows and games](docs/screenshots/mobile-own-profile.jpg) | ![Search on People with one public profile found by its exact username](docs/screenshots/mobile-people-search.jpg) | ![A followed person's public profile with counts and the shows in their library](docs/screenshots/mobile-profile-page.jpg) | ![Follow requests with Approve and Decline for three people](docs/screenshots/mobile-follow-requests.jpg) |

## Development status

Both planned scopes are done: the [mobile first scope](docs/scope/scope.md) (M1 to M11), which made the app the product and shrank the web to the API and three pages, and the [Social scope](docs/scope/social.md) (S1 to S6), which added profiles, following and blocking. The app is not in the App Store or Google Play yet. Each scope ends with what was left out on purpose, such as push notifications, Google sign in and an activity feed.

The decisions behind each feature are in [docs/specs/](docs/specs/), and the plans for smaller changes in [prompts/](prompts/).

## How it fits together

```mermaid
flowchart LR
  phone["Mobile app<br/>Expo, iOS and Android"]
  browser["Browser"]
  subgraph server["Server: Next.js on Netlify"]
    api["API<br/>/api/v1"]
    pages["Three web pages"]
  end
  tmdb["TMDB<br/>movies and TV"]
  igdb["IGDB<br/>games"]
  supabase["Supabase<br/>accounts and your data"]

  phone --> api
  phone -. sign in .-> supabase
  browser --> pages
  server --> tmdb
  server --> igdb
  server --> supabase
```

The mobile app signs in with Supabase Auth directly and reaches the catalog and your data only through `/api/v1`. The TMDB token and IGDB credentials stay on the server, and Postgres row level security keeps every tracking row to its owner. What another person may see goes only through a few database functions that check the profile's visibility, follows and blocks first.

## Local setup

You will want Node.js 22 (the version CI and Netlify use), the pnpm version pinned in the `packageManager` field of [package.json](package.json), and a running Docker compatible container runtime for local Supabase and the database tests. For the app you also need Xcode with the iOS Simulator, Android Studio with an Android emulator, or both.

From a clone of this repository:

```sh
pnpm install --frozen-lockfile
cp apps/mobile/.env.example apps/mobile/.env.local
cp apps/server/.env.example apps/server/.env.local
```

If a `.env.local` already exists, update it from the example instead of overwriting it. Each example explains its settings. Keep real credentials in the ignored local files.

### Credentials

- **TMDB:** an API Read Access Token, for movies and shows.
- **IGDB:** the Client ID and Client Secret of a Twitch application, for games. [apps/server/.env.example](apps/server/.env.example) walks you through creating one.

Both stay on the server and never reach the app or the browser. The app's `.env.local` holds only public values: the Supabase URL and publishable key, and the API address.

### Start local Supabase

The CLI and project configuration are already in the repo, so you can skip `supabase init`. With your container runtime running, from the repository root:

```sh
pnpm exec supabase start
pnpm exec supabase status
```

The first start downloads the container images and applies the migrations and the local seed. Local Studio is at [127.0.0.1:54323](http://127.0.0.1:54323), and Mailpit, which catches confirmation and recovery emails, is at [127.0.0.1:54324](http://127.0.0.1:54324). Copy the publishable key that `status` prints into `apps/mobile/.env.local`.

To rebuild the database from the migrations and seed, run `pnpm exec supabase db reset`. It erases local data only. It is also worth running before `pnpm test:db`, since leftover test data can make the database tests fail.

See the [Supabase local development guide](https://supabase.com/docs/guides/local-development/cli/getting-started) for container runtime setup. These commands start local services only; they never touch the cloud project.

### Start the server

The app needs the server's API running. The API and the three web pages run together:

```sh
pnpm dev:docker
```

This runs the Next.js development server against the local Supabase stack, starting the stack first if it is not running. It sets the local URL, the publishable key and a site URL of `http://localhost:3000` for this process only, and those win over `.env.local`; everything else, such as the TMDB and IGDB credentials, still comes from `.env.local`. A port other than 3000 is refused, because the local auth redirect allow list in `supabase/config.toml` only covers that origin.

Open [localhost:3000](http://localhost:3000) for the home page; `/privacy` and `/terms` are the other two pages. The API answers at `http://localhost:3000/api/v1`.

### Run the mobile app

`pnpm dev` from the repository root starts Metro, the Expo dev server. The three ways below run from `apps/mobile`; the details are in [apps/mobile/AGENTS.md](apps/mobile/AGENTS.md).

<details>
<summary><strong>In the iOS Simulator</strong></summary>

The first run builds the development app and installs it; after that, starting Metro is enough:

```sh
npx expo run:ios
npx expo start --dev-client
```

</details>

<details>
<summary><strong>In the Android emulator</strong></summary>

Start an emulator from Android Studio's Device Manager first. The first run builds the development app and installs it; after that, starting Metro is enough:

```sh
npx expo run:android
npx expo start --dev-client
```

Inside the emulator, `localhost` is the emulator itself, so forward Metro, the server and local Supabase to your Mac:

```sh
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3000 tcp:3000
adb reverse tcp:54321 tcp:54321
```

If the app loses Metro after a relaunch, run the three lines again and reopen it.

</details>

<details>
<summary><strong>On your phone over Wi‑Fi, with Expo Go</strong></summary>

A phone can't reach your Mac's `localhost`, so give the app your Mac's network address in a gitignored `apps/mobile/.env.development.local`. Print the address with `ipconfig getifaddr en0`:

```sh
EXPO_PUBLIC_API_BASE_URL=http://<your-mac-ip>:3000
EXPO_PUBLIC_SUPABASE_URL=http://<your-mac-ip>:54321
```

Then start Metro and scan the QR code: with the camera on an iPhone, or from the Expo Go app on Android. The phone and the Mac must be on the same Wi‑Fi:

```sh
npx expo start --go --lan
```

</details>

<details>
<summary><strong>On your iPhone anywhere, with a free Apple ID</strong></summary>

A Release build carries its own code and talks to production, so it works on mobile data with no Mac running. Put the production values in a gitignored `apps/mobile/.env.production.local`. With your Apple ID added in Xcode and the phone plugged in:

```sh
APP_VARIANT=personal npx expo prebuild --clean -p ios
APP_VARIANT=personal npx expo run:ios --configuration Release --device <udid> --no-bundler
```

`APP_VARIANT=personal` installs it as "BeStats Personal" under its own bundle ID, so the store ID stays free. Apple stops apps signed with a free Apple ID from opening after 7 days; rerun the second command to reinstall. Your data lives on the server, so nothing is lost.

</details>

#### Local test accounts

The seed creates two confirmed users on the local stack. The database tests use them, and they are handy for trying sign in and tracking:

| Email | Password |
| --- | --- |
| `user-a@example.test` | `password-a` |
| `user-b@example.test` | `password-b` |

They exist only locally and are never applied to a deployed project.

## Everyday commands

From the repository root unless noted.

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start Metro, the Expo dev server for the app. |
| `pnpm dev:docker` | Start the server (API and web pages) against the local Supabase stack. |
| `pnpm dev:server` | Start the server with the settings in `apps/server/.env.local`. |
| `pnpm typecheck` | Check TypeScript in every package. |
| `pnpm lint` | Check formatting and lint rules with Biome, the app included. |
| `pnpm lint:ci` | The same check as CI, failing on warnings too. |
| `pnpm format` | Apply Biome formatting and fixes. |
| `pnpm test` | Run the fixture based tests in every package; no live providers or credentials needed. |
| `pnpm --filter @bestats/mobile test` | Run only the app's tests (Jest and React Native Testing Library). |
| `pnpm test:db` | Run the pgTAP database tests against the local Supabase stack. |
| `pnpm api:local` | Run the API routes against the local stack with both seeded users. |
| `pnpm tokens` | Regenerate the server pages' CSS copy of the colour tokens after a token change. |
| `pnpm db:types` | Regenerate the database types from local Supabase. |
| `pnpm db:types:check` | Check the generated database types still match local Supabase. |
| `pnpm tmdb:live` | Run the opt in live TMDB checks; needs network access and a real token. |
| `pnpm igdb:live` | Run the opt in live IGDB checks; needs network access and real Twitch credentials. |
| `pnpm build` | Create a production build of the server. |
| `pnpm version:bump` | Raise the product version in all five files (`patch`, `minor` or `major`). |

The live checks read their credentials from the environment or `apps/server/.env.local` and skip when none are set. A placeholder is not a valid credential, and passing fixture tests does not prove a live integration works.

[CI](.github/workflows/checks.yml) runs type checking, linting, the fixture tests and a production build on Node 22. The database tests run when files under `supabase/` change.

## Deployment

Netlify is the only host for the server and its API, at [bestats-app.netlify.app](https://bestats-app.netlify.app), on the Free plan, with functions in Ohio. It builds only when you deploy by hand (each production deploy costs 15 of the 300 monthly credits), and `apps/server/netlify.toml` holds the build and the `/api` rate limit. The same origin is the app link host and the Supabase site URL. The phone app reads it from `EXPO_PUBLIC_API_BASE_URL`. Schema and auth settings reach the cloud only from this repo, through `supabase db push --remote` and `supabase config push` (Supabase CLI v3 needs `--remote` to target the cloud). The runbook, including the rate limit and the Netlify setup, is [docs/deploy.md](docs/deploy.md).

## Repository map

| Path | Contents |
| --- | --- |
| [apps/mobile/](apps/mobile/) | The Expo app: Expo Router screens, components, the API client and the session store. |
| [apps/server/app/](apps/server/app/) | Next.js routes: the app's API under `api/v1/`, the home page, `/privacy`, `/terms`, metadata routes and global styles. |
| [apps/server/components/](apps/server/components/) | The three pages' UI: the slim header and footer, legal components and store pills, in the glass design system. |
| [apps/server/lib/tmdb/](apps/server/lib/tmdb/) | Server only TMDB access, caching, normalization and fixtures. |
| [apps/server/lib/igdb/](apps/server/lib/igdb/) | Server only IGDB access, token handling, catalog filter and fixtures. |
| [apps/server/lib/supabase/](apps/server/lib/supabase/) | The Supabase client each `/api/v1` request creates with the caller's token. |
| [apps/server/lib/](apps/server/lib/) | The API's auth, tracking and search commands, the visitor region, SEO and helpers. |
| [packages/core/](packages/core/) | `@bestats/core`: the pure rules, API shapes, messages, legal facts, generated database types and colour tokens both apps share. |
| [supabase/](supabase/) | Local configuration, declarative schemas, migrations, seed and database tests. |
| [scripts/](scripts/) | The local dev stack, the local API checks and the database type check. |
| [docs/](docs/) | Scopes, specs, reviews, the deploy runbook and screenshots. |
| [prompts/](prompts/) | Implementation plans prepared for approval. |
| [.github/](.github/) | CI, issue forms and the pull request template. |

## Working on BeStats

This is a solo project built with the help of AI agents. Before you change anything, it helps to read [AGENTS.md](AGENTS.md) and the `AGENTS.md` in the folder you are touching. The usual loop is: write a plan in `prompts/`, get it approved, implement it, then report the checks you actually ran.

Work on a `feat/<slug>` branch and merge through a pull request. Changes to `main` need passing CI and an up to date branch; no approving reviewer is required. [Issue forms](https://github.com/kris1027/BeStats/issues/new/choose) capture bugs and features with observable acceptance criteria, and blank issues stay available for anything else.

## Credits

Movie and TV data comes from [TMDB](https://www.themoviedb.org) and game data from [IGDB](https://www.igdb.com). TMDB's required notice and the IGDB credit are on the `/terms` page.

## License

Copyright (c) 2026 kris1027. All rights reserved. The source is public so you can read it, but no license is granted to use, copy, modify or distribute it without written permission. See [LICENSE](LICENSE).
