import { v1FollowParamsSchema } from "@bestats/core/api/v1/people";

import { followAnswer } from "@/lib/api/v1/follows";
import { bearerDeps } from "@/lib/api/v1/tracking";
import { withV1 } from "@/lib/api/v1/with-v1";
import { blockCommand, unblockCommand } from "@/lib/auth/commands/follows";

/** `PUT /api/v1/me/blocked/{userId}`: blocks someone (spec 0047, AC-3, AC-7). */
export const PUT = withV1({
  name: "me.blocked.put",
  auth: "bearer",
  input: { params: v1FollowParamsSchema },
  handler: async ({ input, user }) =>
    followAnswer(await blockCommand(bearerDeps(user), input.params.userId)),
});

/** `DELETE /api/v1/me/blocked/{userId}`: ends the caller's own block (AC-9). */
export const DELETE = withV1({
  name: "me.blocked.delete",
  auth: "bearer",
  input: { params: v1FollowParamsSchema },
  handler: async ({ input, user }) =>
    followAnswer(await unblockCommand(bearerDeps(user), input.params.userId)),
});
