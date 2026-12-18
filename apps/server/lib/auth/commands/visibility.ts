import "server-only";

import type {
  V1Visibility,
  VisibilityWriteError,
} from "@bestats/core/api/v1/profile";
import { AUTH_OUTCOME } from "@bestats/core/auth/messages";

import type { TrackingDeps } from "@/lib/tracking/commands/run";

import { classifyVisibilityWriteError } from "../supabase-error";

/**
 * The visibility writes behind `PUT /api/v1/me/profile/visibility` and
 * `PUT /api/v1/me/profile/visibility-prompt` (spec 0043), beside the username
 * commands so the routes hold no rules of their own (spec 0033, AC-5). Each
 * takes the caller's verified user and RLS bound client in `deps` and never
 * reads the session itself; none throws or logs.
 *
 * The database decides what a choice does: `set_profile_visibility` is the
 * only writer of `visibility` (spec 0042, AC-2), and the prompt flag is the one
 * column `authenticated` may update besides the username (spec 0043, AC-12).
 */

type Result<T> =
  | ({ ok: true } & T)
  | { ok: false; error: VisibilityWriteError };

/**
 * Saves the caller's Public or Private choice through `set_profile_visibility`,
 * which takes the caller from the token. Saving the value already set succeeds
 * and changes nothing that anyone sees. No username yet (`BS007`) is
 * `username_required` (spec 0043, AC-10).
 */
export async function setVisibilityCommand(
  deps: TrackingDeps,
  input: { visibility: V1Visibility },
): Promise<Result<{ visibility: V1Visibility }>> {
  try {
    const supabase = await deps.getClient();
    const { error } = await supabase.rpc("set_profile_visibility", {
      p_visibility: input.visibility,
    });
    if (error) return { ok: false, error: classifyVisibilityWriteError(error) };
    return { ok: true, visibility: input.visibility };
  } catch {
    return { ok: false, error: AUTH_OUTCOME.unexpected };
  }
}

/**
 * Remembers that the caller closed the one time visibility sheet (spec 0043,
 * AC-11). The update returns the row because RLS turns a missing row into
 * zero rows with no error; with no row there is no username yet, which is
 * `username_required`. Repeating it changes nothing.
 */
export async function dismissVisibilityPromptCommand(
  deps: TrackingDeps,
): Promise<Result<object>> {
  try {
    const supabase = await deps.getClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({ visibility_prompt_dismissed: true })
      .eq("user_id", deps.userId)
      .select("user_id");
    if (error) return { ok: false, error: AUTH_OUTCOME.unexpected };
    if (!data || data.length === 0) {
      return { ok: false, error: AUTH_OUTCOME.usernameRequired };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: AUTH_OUTCOME.unexpected };
  }
}
