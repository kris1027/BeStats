import {
  VISIBILITY_ERROR_TO_V1,
  v1VisibilityBodySchema,
} from "@bestats/core/api/v1/profile";
import { AUTH_MESSAGES } from "@bestats/core/auth/messages";

import { bearerDeps } from "@/lib/api/v1/tracking";
import { v1Fail, v1Ok, withV1 } from "@/lib/api/v1/with-v1";
import { setVisibilityCommand } from "@/lib/auth/commands/visibility";

/**
 * `PUT /api/v1/me/profile/visibility` (spec 0043, AC-10): saves the caller's
 * Public or Private choice, from sign up, the one time sheet or Account. The
 * user id is the verified token's (AGENTS.md section 5), and the answer echoes
 * the saved value so the app shows only what the server confirmed (AGENTS.md
 * section 11). No username yet is 409 `conflict` with reason
 * `username_required`.
 */
export const PUT = withV1({
  name: "me.profile.visibility.put",
  auth: "bearer",
  input: { body: v1VisibilityBodySchema },
  handler: async ({ input, user }) => {
    const result = await setVisibilityCommand(bearerDeps(user), input.body);
    if (result.ok) return v1Ok({ ok: true, visibility: result.visibility });
    return v1Fail(VISIBILITY_ERROR_TO_V1[result.error], {
      reason: result.error,
      message: AUTH_MESSAGES[result.error],
    });
  },
});
