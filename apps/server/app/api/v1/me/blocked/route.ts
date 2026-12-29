import { v1PeopleQuerySchema } from "@bestats/core/api/v1/people";

import { readFollowList } from "@/lib/api/v1/follows";
import { withV1 } from "@/lib/api/v1/with-v1";

/**
 * `GET /api/v1/me/blocked?page=` (spec 0047, AC-11): the people the caller
 * blocked, newest first. Only the person who made a block can ever read it: the
 * caller is the token's and there is no ID to pass (AGENTS.md section 11).
 */
export const GET = withV1({
  name: "me.blocked.get",
  auth: "bearer",
  input: { query: v1PeopleQuerySchema },
  handler: ({ input, user }) =>
    readFollowList(user, "my_blocked", input.query.page),
});
