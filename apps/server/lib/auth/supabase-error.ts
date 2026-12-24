import "server-only";

import type { VisibilityWriteError } from "@bestats/core/api/v1/profile";
import { classifyAuthFailure } from "@bestats/core/auth/auth-error";
import { AUTH_OUTCOME, type AuthOutcome } from "@bestats/core/auth/messages";
import type { FollowError } from "@bestats/core/people/follow";
import {
  type AuthError,
  isAuthSessionMissingError,
  isAuthWeakPasswordError,
} from "@supabase/supabase-js";

/**
 * Classifies a Supabase auth error into one of our outcomes (spec 0005).
 *
 * Done in one place for two reasons. The wording stays consistent across every
 * form, and, more importantly, this is the only function that ever touches the
 * raw error object. That object can carry the offending password or token in
 * its message, so it must never reach a log or a rendered message; here it is
 * reduced to a code and thrown away (AC-19).
 *
 * The matching itself is `classifyAuthFailure` in core, so the app reads the
 * same rule (AGENTS.md section 5); this half only pulls off the facts that
 * need auth-js's type guards, `reasons` and the missing session rewrite.
 *
 * @param error The error Supabase returned.
 * @returns The outcome to show and log.
 */
export function classifyAuthError(error: AuthError): AuthOutcome {
  return classifyAuthFailure({
    code: error.code,
    status: error.status,
    reasons: isAuthWeakPasswordError(error) ? error.reasons : undefined,
    sessionMissing: isAuthSessionMissingError(error),
  });
}

/**
 * Classifies a refused `profiles` write into one of our outcomes
 * (prompts/account-username.md at v0.0.105).
 *
 * Lives beside `classifyAuthError` so this file stays the only code that reads
 * a raw Supabase error (`lib/auth/AGENTS.md`). Only the SQLSTATE is read:
 *
 * - `23505`, the unique index: the name is taken.
 * - `23514`, a check: Zod catches the format first, so in practice this is a
 *   reserved name, which is reported as taken so the list cannot be probed.
 * - `BS002`, raised by `guard_username_change`: the weekly lock.
 *
 * @param error Anything with an optional string `code`, as PostgREST returns.
 * @returns The outcome to show and log.
 */
export function classifyProfileWriteError(error: {
  code?: string | null;
}): AuthOutcome {
  switch (error.code) {
    case "23505":
    case "23514":
      return AUTH_OUTCOME.usernameTaken;
    case "BS002":
      return AUTH_OUTCOME.usernameLocked;
    default:
      return AUTH_OUTCOME.unexpected;
  }
}

/**
 * Maps a refused visibility write to its outcome (spec 0043, AC-10). Lives
 * here so this file stays the only reader of a raw Supabase error
 * (`lib/auth/AGENTS.md`), and matches on the SQLSTATE only, never message
 * text, so no raw error reaches a client or a log (AGENTS.md section 11):
 *
 * - `BS007`, raised by `set_profile_visibility`: the caller has no username
 *   yet, so there is no profile to choose for.
 *
 * @param error Anything with an optional string `code`, as PostgREST returns.
 * @returns The outcome to answer and log.
 */
export function classifyVisibilityWriteError(error: {
  code?: string | null;
}): VisibilityWriteError {
  return error.code === "BS007"
    ? AUTH_OUTCOME.usernameRequired
    : AUTH_OUTCOME.unexpected;
}

/**
 * Maps a refused `delete_own_account()` to its outcome (spec 0033, child 0036;
 * AC-12). Lives here so this file stays the only reader of a raw Supabase
 * error (`lib/auth/AGENTS.md`):
 *
 * - `42501`, raised with no `auth.uid()`: the session ended.
 *
 * @param error Anything with an optional string `code`, as PostgREST returns.
 * @returns The outcome to answer and log.
 */
export function classifyAccountDeleteError(error: {
  code?: string | null;
}): AuthOutcome {
  return error.code === "42501"
    ? AUTH_OUTCOME.sessionExpired
    : AUTH_OUTCOME.unexpected;
}

/**
 * Maps a refused `find_profile` to why there is no answer (spec 0044, AC-14),
 * here for the same reason as the ones above:
 *
 * - `BS009`: the caller already made this hour's 300 lookups.
 *
 * @param error Anything with an optional string `code`, as PostgREST returns.
 */
export function classifyLookupError(error: {
  code?: string | null;
}): "limit_reached" | "failed" {
  return error.code === "BS009" ? "limit_reached" : "failed";
}

/**
 * Maps a refused follow action to its error word (spec 0046, API surface),
 * here for the same reason as the ones above, by SQLSTATE only:
 *
 * - `BS005`: nobody the caller may follow, or no request to answer.
 * - `BS006`: 100 new follows in the last 24 hours.
 * - `BS007`: the caller has no username or has not chosen a visibility.
 * - `BS008`: the caller blocked this person.
 *
 * @param error Anything with an optional string `code`, as PostgREST returns.
 */
export function classifyFollowError(error: {
  code?: string | null;
}): Exclude<FollowError, "request_gone"> {
  switch (error.code) {
    case "BS005":
      return "not_found";
    case "BS006":
      return "follow_limit_reached";
    case "BS007":
      return "profile_not_ready";
    case "BS008":
      return "blocked_by_you";
    default:
      return "unexpected";
  }
}
