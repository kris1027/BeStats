# Rationale: profile visibility, follow and block model

## Context

Until now every row in BeStats belonged to one person and only that person could read it. Row Level Security (Postgres rules that filter rows by owner) said so on every table. Social breaks that shape: some people may see some of another person's data, and that depends on a choice, an approval and a block.

Four forces shape the decision:

- **The database is reachable without the app.** The mobile app ships Supabase's public key, so any signed in user can call the data API directly. A rule that lives only in the server is not a boundary.
- **Some answers must hide their reason.** A blocked user must not tell a block from a missing account, and a declined sender must not learn of the decline. A table read or a constraint error gives both away easily.
- **Library pages need TMDB and IGDB.** Postgres holds no catalog data, so it cannot say which library page a show sits on. The server needs enough raw state to place titles, but whatever it can read, an allowed viewer can read too.
- **The data is personal (GDPR).** Existing users were told that only they see their username. Sharing has to wait for their choice, and should carry no more than a screen needs.

Scope S1 also asks that the tracking tables stay owner only, that no elevated key is used, and that derived numbers are never stored. Without this decision, S2 to S6 would each invent part of it.

## Options considered

### Option 1: Closed tables behind narrow functions

The new tables have no client access. One function per read or action checks the caller and returns only what they may see.

**Pros**:
- One access helper decides for every read, and tests can cover it as a matrix.
- Refusals are uniform, so blocks and declines stay hidden.
- The tracking tables and their policies do not change.

**Cons**:
- Many functions bypass RLS, and each one must be right.
- More SQL, and a longer list of exceptions in the security sweep.

### Option 2: Table writes with RLS policies and triggers

Clients insert, update and delete follows and blocks directly. Policies limit the rows, and triggers set the status and the cap. This was the scope's first wording.

**Pros**:
- Closer to the rest of the schema, with fewer definer functions.
- Policies state ownership next to the table.

**Cons**:
- The triggers still need elevated rights, because the sender cannot read the target's visibility or blocks.
- Letting senders read their own rows would show them `declined`.
- A refused insert has to fail in a way that looks like a missing account, which is fragile.

### Option 3: RLS policies on the tracking tables that admit followers

Extend each tracking table's select policy to public profiles and approved followers.

**Pros**:
- No projection functions; the existing library queries work for other people's rows.

**Cons**:
- It exposes whole rows: every watch time and every episode mark.
- Every owner read pays for the follow and block checks.
- It breaks the scope's rule that tracking tables stay owner only.

### Option 4: Enforce it in the Next.js server with an elevated key

The server checks access in TypeScript and reads with the service role.

**Pros**:
- The rules sit in TypeScript, next to the catalog code.

**Cons**:
- One server bug exposes everyone, with nothing underneath to stop it.
- AGENTS.md section 5 forbids the service role key in application code.

## Rationale

Option 1 is the only one where a direct request and the app meet the same rules and where refusals can hide their reason. Option 2 looks lighter, but it needs elevated triggers anyway and leaks the decline through the sender's own row. Option 3 shares times and episode marks that no planned screen shows. Option 4 removes the database as a boundary.

The Supabase skill advises keeping definer functions out of the exposed schema. These have to be callable through the data API, so a private schema would only add a thin public wrapper around each one, with the same reach. The project already handles this with functions in `public` named one by one in the security sweep, so this spec follows that. The access helper is the exception: it is not a definer function and no client can run it.

Smaller decisions:

- **Invisible until chosen**, rather than shown as private. The table comment promised that nobody else sees a username, and an unanswered prompt is not consent.
- **A `declined` status**, rather than deleting the row. A sender who sees Follow again knows what happened. Going public deletes these rows, because approving them would give a refused person access that lasts after the profile goes private again.
- **A log for the cap**, rather than counting follows. Cancelled follows leave no row, so counting rows would let someone ask and cancel without end. Two counters on `profiles` would be simpler, but allow 200 around a window's edge.
- **A summary per season**, rather than every episode. `classifyShow` uses only the furthest watched episode, and `showRating` takes season means, so both core rules run unchanged on the summary. Sums and counts cross the boundary instead of means, which keeps full precision.
- **Account IDs for actions**, rather than usernames. A name can change hands between showing a list and tapping a button.
- **Positions instead of times.** Viewers get the owner's order, and a position cannot be turned back into a date.
- **Row locks in one order**, rather than serializable transactions. Those need a retry loop that the API does not have.
- **Column grants on `profiles`**, rather than one more escape setting inside the trigger. The database refuses the write before any code runs.
- **`BS005` for every refused library read**, rather than an empty result. An empty library and a lost permission must not look alike.
