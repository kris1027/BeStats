# 0047. Blocking: rationale

## Context

People in BeStats can find each other by exact username, follow, and ask to follow (specs 0044 and 0046). The one thing they cannot do is make someone stop. A private owner can decline a request, but the sender may cancel and ask again, up to 100 times a day. A public owner can remove a follower, who may follow again at once.

Spec 0042 already put blocking in Postgres, with tests: what a block ends, who sees what, and why a blocked person must not learn of it. What is missing is every way to reach it from the app.

These forces shape the design:

- **A block destroys something.** Follows end both ways and never come back, so a slip has a real cost.
- **A block must stay hidden.** Any difference between "blocked" and "no such account" tells the blocked person.
- **Lookups are limited.** Each profile lookup counts toward 300 an hour, so a block should not spend one when the result is already known.
- **Follow writes already have hard won rules.** One write per person at a time, no false success, no write sent for the next user after a sign out.
- **Usernames are text one user shows another.** App stores expect blocking and a way to report. Today reporting is an email address on a web page.
- **Compliance.** Blocks are personal data under GDPR.

Without this feature, the only answer to an unwanted follower is to go private and decline forever.

## Options considered

### Option 1: One more `/me` resource, run by the follow write hook

`/me/blocked` mirrors the follow routes. The app adds `block` and `unblock` to the table that already describes every follow action.

**Pros**:
- The person lock, toasts, Retry, sign out safety and cache rules come for free.
- A follow and a block of the same person can never race in the app.
- The list screen, its states and its paging are reused as they are.

**Cons**:
- Code named after follows now also handles blocks.
- Two existing rules need care: the total of waiting requests, and changing a profile that is already blocked.

### Option 2: The same routes, with a separate block hook in the app

**Pros**:
- Clear names, and no change to the follow code.

**Cons**:
- Copies the hardest code in the feature: the lock, the session checks and the toasts.
- The two hooks must still share one lock, or opposite writes can race.

### Option 3: Block, then always look the person up again

The simplest cache rule: after any write, drop everything about the person and ask again.

**Pros**:
- No table of cache changes for blocks, and always exact.

**Cons**:
- Every block costs a lookup, to learn something the server just confirmed.
- At the hourly cap, a successful block would end on an error page, at the moment someone most needs to see that it worked.

## Rationale

Option 1 fits because a block is one more thing you do about one other person, and it must exclude the others while it runs. Copying the hook would create the race it exists to prevent. Its cost is a slightly wide name, which a later rename can fix.

The lookup is skipped after a block and kept after an unblock on purpose. After a block the app knows the whole view: a name and nothing else. After an unblock it knows nothing, because the person may have changed their visibility meanwhile.

Smaller calls:

- **A header menu, not a button.** Block is rare and destructive, so it should not sit beside Follow on every profile. The menu also gives Report a home.
- **Followers and Follow requests only.** Those are the lists where other people reach you. You chose the people in Following and Requested yourself, and their profile is one tap away.
- **Ask before Unblock too.** It lets the person find you again, and a block cannot always be repeated: someone blocked first cannot block back (spec 0042).
- **Stay on the page after a block.** The changed page is the proof that it worked, and it holds the way back.
- **Blocked shows without a username.** Blocking is a safety action that needs no username, so undoing it must not need one either.
- **Report by email, not a form.** `/terms` already promises an answer to emailed reports. A form needs a table, new rules and a way to read reports, for a volume nobody has seen yet. The runner up is a stored report, and it stays in Follow-up.
- **The account ID in the email.** A username can change once a week, and a report may wait 7 days. The ID still finds the account.
- **A line in `/privacy`.** That page lists what is collected and then says "Nothing else". Once the app itself opens an email to the operator, the page should say what such an email holds. Twelve months is long enough to notice repeated breaches, which `/terms` says may lead to suspension.
