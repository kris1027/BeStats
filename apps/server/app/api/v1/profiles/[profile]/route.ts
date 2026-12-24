import { v1ProfileUsernameParamsSchema } from "@bestats/core/api/v1/people";

import { bearerDeps } from "@/lib/api/v1/tracking";
import { v1Fail, v1Ok, withV1 } from "@/lib/api/v1/with-v1";
import { findProfile } from "@/lib/auth/commands/find-profile";

/**
 * `GET /api/v1/profiles/{username}` (spec 0044): one person's profile by exact
 * username, as the caller may see it. Every kind of "you cannot see this" is
 * the same 404, and the hourly cap is a 429. The folder says `[profile]`, not
 * `[username]`, because Next.js allows one name per dynamic segment and
 * `[profile]/library` beside it takes a user ID.
 */
export const GET = withV1({
  name: "profiles.get",
  auth: "bearer",
  input: { params: v1ProfileUsernameParamsSchema },
  handler: async ({ input, user }) => {
    if (input.params.profile === null) return v1Fail("not_found");
    const found = await findProfile(bearerDeps(user), input.params.profile);
    switch (found.kind) {
      case "found":
        return v1Ok(found.profile);
      case "not_found":
        return v1Fail("not_found");
      case "limit_reached":
        return v1Fail("rate_limited");
      case "failed":
        return v1Fail("internal");
    }
  },
});
