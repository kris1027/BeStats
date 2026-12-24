# 0046. Following and follow requests: rationale

Decision record for [index.md](index.md). `/develop` builds from `index.md` and skips this file.

## Context

Spec 0042 built the whole follow model in Postgres, and spec 0044 built the profile page. Nothing connects them yet: a private profile cannot be asked for access, and follow counts read zero for everyone. Not building this leaves private profiles as a dead end.

The forces at play:

- **The database already decides.** Any signed in user can call it directly, so routes and screens must not add a second set of rules that could drift.
- **Lookups are limited.** Each profile read counts toward 300 an hour. Reading the profile again after every tap would spend them, and at the cap a follow that worked would look like an error.
- **A decline is silent.** The sender must read the same thing before and after. That covers bodies, error reasons, counts and logs, not only screens.
- **There is no push.** A private user learns about a request only from the app itself.
- **Some users have no visibility choice.** They tapped Not now on the one time sheet, and the database refuses their follows.
- **Some actions cannot be taken back.** A declined sender still reads Requested, so they have no reason to ask again. Removing a follower, or unfollowing a private person, can only be repaired by the other side.

Compliance scope: GDPR. The follow graph is personal data, and spec 0043 already describes it in the legal pages.

## Options considered

### Option 1: One resource per list, the app updates its cache

`PUT` and `DELETE` on `/me/following`, `/me/follow-requests` and `/me/followers`. The app updates its cached profile from the confirmed answer and looks up again only when access may have changed.

**Pros**:
- Safe to repeat, and shaped like the tracking routes.
- Costs almost no lookups.

**Cons**:
- The app holds a small table of cache changes, which needs tests.
- Counts can be slightly old until a refresh.

### Option 2: The same routes, always look up again

**Pros**:
- The simplest app code, and always exact.

**Cons**:
- Every tap costs a lookup.
- At the hourly cap a successful follow ends on an error page.

### Option 3: Actions return the whole new profile

**Pros**:
- Exact, in one request.

**Cons**:
- The action spends the lookup on the server instead, or needs a new database function that reads a profile outside the cap.
- List screens would receive a profile they do not need.

### Option 4: One relationship route with an action in the body

**Pros**:
- A single file and contract.

**Cons**:
- One handler with six jobs and mixed errors, unlike every other write route in the project.

## Rationale

Option 1 fits the lookup cap and the existing route style at once. Its cost is the cache table, which stays honest because the answer comes from the database and the risky cases (the answer does not match the cached access, or a private follow ended) go back to a real lookup.

Smaller calls:

- **Wait for the server, not optimistic.** Tracking writes move at once because the app knows the result. Here the result depends on the other person's current visibility, so a guess could show Following for a request that is only waiting.
- **No migration.** The four list functions already give everything the chosen rows show, and an exact count gives the badge number. Follow back buttons and private marks in the lists would each need new columns, so they wait until someone asks.
- **Unfollow always asks in the Following list.** Rows do not say who is private, so the question is worded to be true for both.
- **One badge query, refreshed on its own.** Turning on focus refetching for the whole app would also repeat profile lookups. A timer or a live connection costs more than a number is worth, and a live connection would break the rule that the app reaches state only through `/api/v1`.
- **Always send the follow, then handle the refusal.** The app could check its cached profile first, but the refusal must be handled anyway, so one path is enough.
- **`request_gone` as its own reason.** It lets the app say something true to the owner. It is never sent to a sender.
