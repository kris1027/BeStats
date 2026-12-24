import { v1PeopleQuerySchema } from "@bestats/core/api/v1/people";

import { readFollowList } from "@/lib/api/v1/follows";
import { withV1 } from "@/lib/api/v1/with-v1";

/**
 * `GET /api/v1/me/followers?page=` (spec 0046): the people who follow the caller. Only its owner can ask:
 * the caller is the token's and there is no ID to pass (AGENTS.md section 11).
 */
export const GET = withV1({
  name: "me.followers.get",
  auth: "bearer",
  input: { query: v1PeopleQuerySchema },
  handler: ({ input, user }) =>
    readFollowList(user, "my_followers", input.query.page),
});
