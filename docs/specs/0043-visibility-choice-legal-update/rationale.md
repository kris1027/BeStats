# Rationale: visibility choice and legal update

## Context

Spec 0042 put the Social rules in Postgres. Every profile starts private and unchosen, `set_profile_visibility` is live in production, and nobody can see anyone else until they choose. What is missing is the choice itself: no screen asks for it, and the legal text still says "Your username is shown only to you" and "BeStats publishes nothing you enter".

Five forces shape this feature:

- **Consent and defaults under the GDPR.** Viewing history, ratings and the follow graph are personal data. Art. 25(2) asks that by default, personal data are not made reachable by an indefinite number of people without the person's own action. "Anyone signed in to BeStats" is an indefinite group. (basis: GDPR Art. 25(2))
- **Two kinds of users.** New users meet the choice while signing up. Existing users joined under a policy that promised their username stays private, so they cannot be moved anywhere without their own tap, and most of them open BeStats only to track.
- **The app and the server ship separately.** The app's core schemas are strict, so a new required field in `GET /me/profile` reaches users only after the server serves it (`docs/deploy.md` section 12). Store builds and over the air updates arrive later than the server.
- **The legal text must lead the screens.** The scope says `/privacy`, `/terms`, the store answers and `LEGAL_LAST_UPDATED` change before any user's data reaches another user, and in the same PR as this feature. S3 to S6 add the screens that actually show data.
- **App review.** Public usernames make BeStats an app with user content in the eyes of App Store guideline 1.2, which asks for a filter, a way to report, blocking and published contact details. (basis: App Store Review Guidelines 1.2)

Without a decision here, S3 to S6 would each invent part of the consent flow, and the policy would stay wrong while a database function already lets anyone publish their own profile by hand.

## Options considered

### Option 1: Separate choice screen after sign up, nothing picked in advance

Create account makes the account and claims the name, then a full screen asks Public or Private with neither picked. Existing users get the same screen at launch, every launch, until they answer. The legal text covers only the visibility choice; S4 and S5 update it again.

**Pros**:
- The strongest Art. 25 position: every public profile comes from an explicit tap on an unpicked option.
- Room on its own screen for a longer explanation.

**Cons**:
- An app closed between the two screens leaves an account with no choice, so the prompt path is needed for new users too.
- Asking every launch nags people who only track.
- Two more legal updates and two more store console rounds with S4 and S5.

### Option 2: Public picked in the form, one sheet remembered in the database, the full Social model in the legal text (chosen)

The sign up form gains a Profile visibility section with Public picked. Existing users get one sheet with two equal buttons, Make my profile public and Keep it private, plus Not now; Not now is stored in a new `profiles` column so it holds on every device. Account gets a segmented switch. The legal text describes profiles, follows, requests and blocks in one go.

**Pros**:
- One tap creates the account with the choice, in the same native form people already use.
- Most new profiles end up public, which gives Social something to show.
- Existing users are asked once, on every device, and never nagged.
- One legal and store update for all of Social.

**Cons**:
- Public picked in advance is weaker under Art. 25 than an unpicked choice, and rules out consent as the legal basis (a preselected option is not valid consent, Planet49).
- A schema change for a flag that a phone could have kept.
- The policy describes follows and blocks before their screens exist.

### Option 3: Private picked in advance, Account switch only

The form shows the choice with Private picked; no sheet for existing users, who find the switch in Account if they look.

**Pros**:
- Clearly meets Art. 25 by default.
- The least code: no sheet, no gate, no new column.

**Cons**:
- Few people change a default, so Social would start nearly empty.
- Existing users would almost never discover it.

## Rationale

Option 2 follows what the owner chose in the design conversation, answer by answer: Public picked in sign up, the choice inside the form, one sheet with Not now stored in the database, equal buttons on the sheet (first Public highlighted; changed to equal after the cross check, since these people joined under a promise that their username stays private), the whole Social model in the legal text, contract as the legal basis, a segmented Account switch, username rules with a reset clause, reporting by email, and two small routes.

Two of those choices went against my recommendation, and the record should say so plainly. The owner preferred Public picked in advance; I recommended nothing picked, because Art. 25(2) and the EDPB guidance on data protection by default point to the most protective setting, and an unpicked choice still lets Public lead. Public picked works, but it is the weak spot a regulator or a reviewer would look at first, so it is accepted below as a known risk with mitigations. The owner also preferred the database over a phone flag for "sheet shown"; that costs one migration and a pgTAP change, and buys a sheet that holds across devices and reinstalls. A boolean with no time keeps the data small.

The rest follows from the forces. Contract (Art. 6(1)(b)) is the only basis that works with a preselection, and it fits: showing a profile the way its owner set it is the service the person chose. It is arguable, though: a reviewer may say showing ratings to others is not necessary to deliver tracking, and point to consent or legitimate interest instead. That, with the preselection, is the weakest point of this design. The legal text covers all of Social now because the database already allows all of it, so describing only the switch would leave the policy short of what the system can do. The two small routes keep `PUT /me/profile` a username route with its own errors, and let each new write map `BS007` the same way. The Account tracer goes first because it is the shortest end to end path through every layer and proves the write before the sign up form and the sheet depend on it.

### Art. 25 assessment of the Public preselection (AC-16)

**Question.** Does a sign up form with Public picked in advance meet GDPR Art. 25(2), data protection by default?

**Reading.** Art. 25(2) says that by default, personal data must not be made accessible without the individual's intervention to an indefinite number of people. A public BeStats profile is visible to anyone signed in, an indefinite group. The EDPB guidelines on Art. 25 ask that defaults be the most data protective choice. A preselected Public option is therefore a risk: a regulator could say the person never really intervened. (basis: GDPR Art. 25(2); EDPB Guidelines 4/2019)

**Result.** Not clearly compliant on its own. The owner accepted the preselection on 2026-12-18, knowing this, with these mitigations, which together make the choice an active one:

1. The section is always on screen in the form, directly above Create account, never behind a link or a later step (AC-1).
2. Its footer says in plain words what Public shows and to whom, and that Account changes it any time (AC-1).
3. Private is one tap away on the same control.
4. Nothing becomes public without a tap on a control showing Public; a failed save leaves the account private (AC-2, Key invariants).
5. People who joined under the old policy are never made public without tapping the Public button, and their sheet shows Public and Private as equal buttons (AC-4, AC-6).
6. The legal basis is contract, not consent, so the preselection does not invalidate a consent (Planet49).
7. `/privacy` says that Public is picked in advance and how to change it (AC-13).

**Revisit** if a regulator, a store reviewer or a user complaint questions it; the change is then a one line default in the form.

### Legal text outline

`/privacy`:
- **What we collect**: account data keeps email, username and password hash, with "Your username is shown only to you" replaced by a pointer to the new section; add **Social data**: who you follow, follow requests you send and receive, and who you blocked, stored without dates shown to anyone.
- **New section, "Your profile and other users"**: what a profile shows (username, follower and following counts; with access: counts, personal ratings and library pages; never a time or watch date, never a single episode's mark), who sees it (public: anyone signed in in the app; private: approved followers; everyone else: username and follow counts only), exact username lookup only, nothing on the website or in search engines, Public picked in advance at sign up and the switch under Account, going private keeps followers, going public approves waiting requests, follower lists visible only to their owner, a block hides your profile from that person.
- **Why we use it**: add showing your profile as you set it, legal basis contract (Art. 6(1)(b)); add the daily follow limit under legitimate interest (abuse prevention).
- **How long we keep it**: account deletion also removes your follows, requests and blocks, in both directions.
- **Security**: database rules decide who sees what, not the app.
- **Your rights**: the switch is the way to stop showing your profile; follows, blocks, the visibility choice and whether the profile sheet was dismissed are part of a data copy on request.

`/terms`:
- **Acceptable use**: replace the "private, publishes nothing" sentence with how profiles work in short and a link to the Privacy Policy section; add: don't harass or follow people in bulk.
- **New section, "Usernames"**: your username is visible to other users; no impersonation of a person, brand or BeStats; nothing offensive, hateful, sexual or unlawful; we may reset a name that breaks this and you then pick a new one; repeated breaches may lead to suspension (the existing clause); report a username by emailing the contact address, handled within `USERNAME_REPORT_DAYS` days.

### Store answers (for `docs/store-privacy-labels.md`)

- **What the app collects** gains a row: follows, follow requests and blocks; why: Social; where: Supabase, readable only through the spec 0042 functions.
- **App Store Connect**: no new data type. The follow graph and blocks go under the existing **Other User Content**, App Functionality, linked to the user, not used for tracking. Apple's labels describe collection, not who in the app can see the data, and its page gives no rule that visibility to other users changes the label. The username stays under User ID. Review notes for 1.2: blocking (S6), reporting by email to the contact address in `/terms`, the reserved names check as the only filter today.
- **Google Play Data safety**: still **collected, not shared**. Play's definition of sharing excludes a transfer made by a specific user initiated action when the user reasonably expects the data to be shared, which is what choosing Public and following someone are. The App activity row keeps Other user generated content, now covering the follow graph and blocks.
- The "When this goes stale" list gains: S4's Report button and any word filter change the 1.2 notes.

## References

**Project sources**:
- `AGENTS.md` sections 7, 8 and 11, and Commands and repo facts (legal facts, the deploy order).
- Spec [0042](../0042-profile-visibility-follow-block/index.md): `set_profile_visibility`, `BS007`, the column grants, AC-1, AC-2 and AC-11.
- `docs/scope/social.md`, S2 and Decisions every slice keeps.
- `docs/store-privacy-labels.md`, `docs/deploy.md` section 12.
- `supabase/AGENTS.md`: a new client written column needs its own grant.

**Practices & standards**:
- GDPR Art. 25(2), data protection by default, and Art. 6(1)(b), contract.
- EDPB Guidelines 4/2019 on Article 25 Data Protection by Design and by Default, version 2.0 (the page was checked; its body text was not read).
- CJEU Planet49, C-673/17 (a preselected checkbox is not valid consent); cited by name, link not verified.
- App Store Review Guidelines 1.2, User Generated Content.
- Google Play Data safety, the definition of sharing and its user initiated exception.

**Links** (web verified):
- GDPR Art. 25 summary: https://gdpr-info.eu/art-25-gdpr/
- EDPB Guidelines 4/2019: https://www.edpb.europa.eu/documents/guideline/guidelines-42019-on-article-25-data-protection-by-design-and-by-default_en
- Google Play Data safety: https://support.google.com/googleplay/android-developer/answer/10787469?hl=en
- App Store Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Apple App Privacy details: https://developer.apple.com/app-store/app-privacy-details/
