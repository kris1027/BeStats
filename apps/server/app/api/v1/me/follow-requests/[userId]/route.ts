import { v1FollowParamsSchema } from "@bestats/core/api/v1/people";

import { followAnswer } from "@/lib/api/v1/follows";
import { bearerDeps } from "@/lib/api/v1/tracking";
import { withV1 } from "@/lib/api/v1/with-v1";
import { approveCommand, declineCommand } from "@/lib/auth/commands/follows";

/** `PUT /api/v1/me/follow-requests/{userId}`: approves (spec 0046, AC-11). */
export const PUT = withV1({
  name: "me.follow-requests.put",
  auth: "bearer",
  input: { params: v1FollowParamsSchema },
  handler: async ({ input, user }) =>
    followAnswer(await approveCommand(bearerDeps(user), input.params.userId)),
});

/** `DELETE /api/v1/me/follow-requests/{userId}`: declines, silently (AC-12). */
export const DELETE = withV1({
  name: "me.follow-requests.delete",
  auth: "bearer",
  input: { params: v1FollowParamsSchema },
  handler: async ({ input, user }) =>
    followAnswer(await declineCommand(bearerDeps(user), input.params.userId)),
});
