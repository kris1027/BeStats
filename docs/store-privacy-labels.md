# Store privacy labels

The answers to give App Store Connect (App Privacy) and the Google Play Console (Data safety) for the BeStats app, written so they match `/privacy` (spec [0033](specs/0033-mobile-app-expo/index.md), AC-15). Each answer names the `/privacy` text or the code it rests on, so when either changes you can see which answer moves with it.

Recorded on 2026-12-29 against `LEGAL_LAST_UPDATED` 2026-12-29. That update added the messages you send us, a report started in the app among them (spec [0047](specs/0047-blocking/index.md), AC-18), and changes no answer here: the report is an email you send from your own mail app, so the app itself collects nothing for it. The one before it, 2026-12-23, added the hourly profile lookup limit (spec [0044](specs/0044-people-search-profile-pages/index.md), AC-19) and changed no answer either. The one of 2026-12-19 added profiles, follows and blocks (spec [0043](specs/0043-visibility-choice-legal-update/index.md), AC-15). If you change `PROCESSORS` or `/privacy`, read this file again in the same PR.

## What the app actually collects

| Data | Why | Where it lives | Rests on |
|---|---|---|---|
| Email address | Your account and sign in | Supabase Auth | `/privacy`, "What we collect" |
| Username and user ID | Your account; the username is visible to other signed in users | Supabase (`profiles`, `auth.users`) | AGENTS.md section 8; `/privacy`, "Your profile and other users" |
| Profile visibility, and whether the one time profile question was dismissed | Social: who may see your profile | Supabase (`profiles`), written only through `set_profile_visibility` and the owner's own row | `/privacy`, "Your profile and other users" |
| Follows, follow requests and blocks | Social: following people and hiding from them | Supabase (`user_follows`, `user_blocks`), readable only through the spec 0042 functions | `/privacy`, "What we collect" and "Your profile and other users" |
| Marks, ratings, tracked shows, game statuses | The app's whole purpose | Supabase, your rows only (RLS) | `/privacy`, "What we collect" |
| Password | Sign in | Supabase stores only a hash | `/privacy`, "Security" |
| IP address and device details | Requests to our API (Netlify logs), image loads (TMDB, IGDB), update checks (Expo) | Each provider's own logs | `/privacy`, "Who processes your data" |
| Install ID (a random ID `expo-updates` creates on first launch, not tied to your account) | Every update check sends it to Expo as the `EAS-Client-ID` header | Expo's update service | `/privacy`, "Who processes your data"; `expo-updates` `FileDownloader` |

Not collected: no analytics, no crash reporting, no advertising ID, no precise location (the API reads an approximate country from its host, Netlify, for watch providers and age ratings, uses it for that one answer and never stores it; Play still asks for it, see below), no contacts, photos or health data, no purchases. Nothing is used to track you across other companies' apps or sites.

## App Store Connect, App Privacy

1. **Do you or your third party partners collect data from this app?** Yes.
2. Data types to select, each **linked to the user** unless marked otherwise, **not used for tracking**, purpose **App Functionality** only:
   - Contact Info, **Email Address**.
   - Identifiers, **User ID** (the account ID and the username, which Apple counts as a screen name).
   - User Content, **Other User Content** (marks, ratings, tracked shows and game statuses, and since spec 0043 the follow graph, follow requests, blocks and the profile visibility). Apple's labels describe collection, not who in the app can see the data, so profiles add no new data type.
   - Identifiers, **Device ID**, but **not linked to the user**: the install ID `expo-updates` sends to Expo with each update check. It is random, made on the phone, and never sent with your account.
3. Leave everything else unselected. IP addresses seen only in provider logs, and the country read for one answer and not stored, count as processed briefly rather than collected under Apple's definitions, which matches `/privacy` saying it is not stored.
4. **Privacy Policy URL**: `https://bestats-app.netlify.app/privacy`.
5. **Account deletion** (guideline 5.1.1(v)): the app has it under Account, Delete account. Say so in the review notes.
6. **Review notes for guideline 1.2** (user generated content): usernames are the only text one user shows another. Say that you block someone from the "..." menu on their profile, or on their row in Followers and Follow requests, and that Account, Blocked lists and unblocks them. Say that Report username in the same menu opens an email to the contact address in `/terms` with the username and account ID filled in ("Usernames", answered within `USERNAME_REPORT_DAYS` days), and shows the address when the phone has no mail app. The reserved names check is today's only filter.

## Google Play Console, Data safety

1. **Does your app collect or share any of the required user data types?** Yes.
2. **Is all of the user data collected by your app encrypted in transit?** Yes (every request is https).
3. **Which way can users request that their data is deleted?** In the app (Account, Delete account), and by the delete account URL below.
4. Data types, each **collected**, **not shared** (Supabase, Netlify, TMDB, IGDB and Expo act as service providers, which Play does not count as sharing; showing a profile to another user, or following someone, is a transfer the user starts and expects, which Play's definition of sharing excludes), **processed ephemerally: no**, **required**:
   - Personal info, **Email address**: App functionality, Account management.
   - Personal info, **User IDs**: App functionality, Account management.
   - App activity, **Other user generated content**: App functionality (marks, ratings, tracked shows and game statuses, and the follow graph, follow requests, blocks and profile visibility).
   - Device or other IDs, **Device or other IDs**: App functionality (the `expo-updates` install ID, sent to Expo with each update check).
   - Location, **Approximate location**: App functionality, but **processed ephemerally: yes**. Play counts data read off the device even when it is never stored, and the API derives a country from your connection for where to watch and the age rating (`/privacy`, "What we collect").
5. Leave precise location, financial info, contacts, photos, app info and performance unselected (no crash reporting, no advertising ID).
6. **Delete account URL** (Play asks for a web page that works without the app): `https://bestats-app.netlify.app/privacy#how-long-we-keep-it`, which explains deletion in the app and by email to the contact address.
7. **Privacy policy**: `https://bestats-app.netlify.app/privacy`.

## When this goes stale

- A new processor, analytics, crash reporting or push notifications (spec 0033, Follow up) changes both labels: update `PROCESSORS`, `/privacy`, `LEGAL_LAST_UPDATED` and this file in one PR, then the two consoles.
- Google or Apple sign in adds the provider's account ID to the data types.
- A report that goes anywhere but your own email, such as a form in the app, adds a data type here. That, or a word filter for usernames, also changes the guideline 1.2 review notes.
- YouTube is in `PROCESSORS` for trailers, which the app opens on YouTube only after you press Trailer. The app has no trailer player of its own, so it adds no answer here; a player inside the app would.
- `apps/server/lib/legal/boundary.test.ts` fails when a processor is missing from this file or the date in its second paragraph is not `LEGAL_LAST_UPDATED`, so a legal change makes you reread it.
