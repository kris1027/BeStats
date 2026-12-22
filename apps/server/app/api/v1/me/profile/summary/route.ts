import type { V1ProfileSummary } from "@bestats/core/api/v1/people";

import { bearerDeps } from "@/lib/api/v1/tracking";
import { v1Fail, v1Ok, withV1 } from "@/lib/api/v1/with-v1";
import { readProfileSummary } from "@/lib/auth/commands/profile-summary";

/**
 * `GET /api/v1/me/profile/summary` (spec 0045, AC-10): the caller's six counts
 * as a visitor with full access sees them, for the card at the top of Account.
 * It is apart from `GET /me/profile` so a slow or failed count never takes the
 * username, the visibility or Sign out down with it. No profile row is 404,
 * and a failed or misshapen read 500, never zeros (AGENTS.md section 11).
 */
export const GET = withV1({
  name: "me.profile.summary",
  auth: "bearer",
  handler: async ({ user }) => {
    const read = await readProfileSummary(bearerDeps(user));
    if (!read.ok) return v1Fail("internal");
    if (!read.summary) return v1Fail("not_found");
    const body: V1ProfileSummary = read.summary;
    return v1Ok(body);
  },
});
