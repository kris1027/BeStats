import { v1FollowParamsSchema } from "@bestats/core/api/v1/people";

import { followAnswer } from "@/lib/api/v1/follows";
import { bearerDeps } from "@/lib/api/v1/tracking";
import { withV1 } from "@/lib/api/v1/with-v1";
import { followCommand, unfollowCommand } from "@/lib/auth/commands/follows";

/** `PUT /api/v1/me/following/{userId}`: follows, or asks to (spec 0046, AC-2). */
export const PUT = withV1({
  name: "me.following.put",
  auth: "bearer",
  input: { params: v1FollowParamsSchema },
  handler: async ({ input, user }) =>
    followAnswer(await followCommand(bearerDeps(user), input.params.userId)),
});

/** `DELETE /api/v1/me/following/{userId}`: unfollows or cancels (AC-3). */
export const DELETE = withV1({
  name: "me.following.delete",
  auth: "bearer",
  input: { params: v1FollowParamsSchema },
  handler: async ({ input, user }) =>
    followAnswer(await unfollowCommand(bearerDeps(user), input.params.userId)),
});
