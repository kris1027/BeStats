import { z } from "zod";

import { AUTH_OUTCOME } from "../../auth/messages";
import { usernameSchema } from "../../auth/username";
import type { V1ErrorCode } from "./errors";

/**
 * The profile contracts of `/api/v1` (spec 0035, API surface): the caller's
 * username and when it may next change, and the one route that owns every
 * username write (claim at sign up, change on the account screen), plus the
 * visibility choice and the one time prompt's dismissal (spec 0043). The
 * `profiles` row holds the username, the visibility and when it was chosen,
 * and whether the prompt was closed (AGENTS.md section 8).
 */

/**
 * Who may see a profile, as `profiles.visibility` stores it (spec 0042; the
 * two choices of AGENTS.md section 7).
 */
export const v1VisibilitySchema = z.enum(["public", "private"]);

export type V1Visibility = z.infer<typeof v1VisibilitySchema>;

/**
 * `GET /api/v1/me/profile`. `username` is null while unclaimed, which the app
 * reads as "show the username field first" (spec 0035, Sign up on mobile).
 * `usernameChangeableAt` is when the weekly lock lifts, null when there is no
 * lock to wait for, worked out by `usernameUnlocksAt` as `/account` does.
 *
 * The three visibility fields feed Account's switch and the one time sheet's
 * gate (spec 0043, AC-9). `visibilityChosen` is a boolean on purpose: the time
 * of the choice never leaves the server (AGENTS.md section 7, never a time).
 * They are required, so the app refuses a server that predates them rather
 * than guessing a value it was never told (spec 0043, Build plan release order).
 */
export const v1ProfileSchema = z.object({
  username: z.string().nullable(),
  usernameChangeableAt: z.string().nullable(),
  visibility: v1VisibilitySchema,
  visibilityChosen: z.boolean(),
  visibilityPromptDismissed: z.boolean(),
});

export type V1Profile = z.infer<typeof v1ProfileSchema>;

/**
 * `PUT /api/v1/me/profile` body, checked by the same username rule as both
 * web forms (trimmed, ASCII, not reserved), so a phone can store nothing the
 * web would refuse. The database checks it again (AGENTS.md section 5).
 */
export const v1ProfileBodySchema = z.object({ username: usernameSchema });

/**
 * A successful username write. `changed` is false when the name was already
 * the caller's, the case the web answers "That's already your username."
 * rather than claiming an update (AGENTS.md section 11, no false success).
 */
export const v1ProfileWriteOkSchema = z.object({
  ok: z.literal(true),
  changed: z.boolean(),
});

/** The refusals a username write can return, as the web actions name them. */
export type UsernameWriteError =
  | typeof AUTH_OUTCOME.usernameTaken
  | typeof AUTH_OUTCOME.usernameLocked
  | typeof AUTH_OUTCOME.unexpected;

/**
 * How a refused username write answers over HTTP (spec 0035, Errors): a taken
 * or reserved name and the weekly limit (`BS002`) are 409 `conflict`, told
 * apart by `reason`; anything else is 500.
 */
export const PROFILE_ERROR_TO_V1: Record<UsernameWriteError, V1ErrorCode> = {
  [AUTH_OUTCOME.usernameTaken]: "conflict",
  [AUTH_OUTCOME.usernameLocked]: "conflict",
  [AUTH_OUTCOME.unexpected]: "internal",
};

/**
 * `PUT /api/v1/me/profile/visibility` body (spec 0043, AC-10). Strict, so a
 * client cannot slip in another column; the database alone decides what a
 * choice does (`set_profile_visibility`, AGENTS.md section 11).
 */
export const v1VisibilityBodySchema = z
  .object({ visibility: v1VisibilitySchema })
  .strict();

/**
 * A saved choice, echoing the value the server stored (spec 0043, AC-10), so
 * the app shows only what the server confirmed (AGENTS.md section 11).
 */
export const v1VisibilityWriteOkSchema = z.object({
  ok: z.literal(true),
  visibility: v1VisibilitySchema,
});

/**
 * A saved Not now on the visibility sheet (spec 0043, AC-11), kept on the
 * caller's own row (AGENTS.md section 8).
 */
export const v1PromptDismissOkSchema = z.object({ ok: z.literal(true) });

/**
 * The refusals a visibility or prompt write can return (spec 0043, AC-10,
 * AC-11), each named so the UI never shows a false success (AGENTS.md
 * section 11).
 */
export type VisibilityWriteError =
  | typeof AUTH_OUTCOME.usernameRequired
  | typeof AUTH_OUTCOME.unexpected;

/**
 * How a refused visibility or prompt write answers over HTTP (spec 0043, API
 * surface): no username yet (`BS007`, or no row to update) is 409 `conflict`
 * with reason `username_required` (`AUTH_OUTCOME.usernameRequired`), so the app can say "Choose a username first."
 * rather than a generic failure; anything else is 500 (AGENTS.md section 11, a
 * failed write shows visibly).
 */
export const VISIBILITY_ERROR_TO_V1: Record<VisibilityWriteError, V1ErrorCode> =
  {
    [AUTH_OUTCOME.usernameRequired]: "conflict",
    [AUTH_OUTCOME.unexpected]: "internal",
  };
