import { VISIBILITY_ERROR_TO_V1 } from "@bestats/core/api/v1/profile";
import { AUTH_MESSAGES } from "@bestats/core/auth/messages";

import { bearerDeps } from "@/lib/api/v1/tracking";
import { v1Fail, v1Ok, withV1 } from "@/lib/api/v1/with-v1";
import { dismissVisibilityPromptCommand } from "@/lib/auth/commands/visibility";

/**
 * `PUT /api/v1/me/profile/visibility-prompt` (spec 0043, AC-11): remembers the
 * one time sheet's Not now on the caller's own row, so the sheet never opens
 * again on any device. It takes no body and is safe to repeat. No profile row
 * (no username yet) is 409 `conflict` with reason `username_required`.
 */
export const PUT = withV1({
  name: "me.profile.visibility-prompt.put",
  auth: "bearer",
  handler: async ({ user }) => {
    const result = await dismissVisibilityPromptCommand(bearerDeps(user));
    if (result.ok) return v1Ok({ ok: true });
    return v1Fail(VISIBILITY_ERROR_TO_V1[result.error], {
      reason: result.error,
      message: AUTH_MESSAGES[result.error],
    });
  },
});
