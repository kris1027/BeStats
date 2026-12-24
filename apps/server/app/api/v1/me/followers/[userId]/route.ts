import { v1FollowParamsSchema } from "@bestats/core/api/v1/people";

import { followAnswer } from "@/lib/api/v1/follows";
import { bearerDeps } from "@/lib/api/v1/tracking";
import { withV1 } from "@/lib/api/v1/with-v1";
import { removeFollowerCommand } from "@/lib/auth/commands/follows";

/** `DELETE /api/v1/me/followers/{userId}`: removes a follower (spec 0046, AC-10). */
export const DELETE = withV1({
  name: "me.followers.delete",
  auth: "bearer",
  input: { params: v1FollowParamsSchema },
  handler: async ({ input, user }) =>
    followAnswer(
      await removeFollowerCommand(bearerDeps(user), input.params.userId),
    ),
});
