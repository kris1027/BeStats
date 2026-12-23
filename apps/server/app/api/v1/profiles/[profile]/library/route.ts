import {
  v1ProfileIdParamsSchema,
  v1ProfileLibraryQuerySchema,
} from "@bestats/core/api/v1/people";
import { libraryPageAt } from "@bestats/core/catalog/library-list";

import { readProfileLibraryPage } from "@/lib/api/v1/profile-library";
import { v1Fail, withV1 } from "@/lib/api/v1/with-v1";

/**
 * `GET /api/v1/profiles/{userId}/library?type=&path=&page=` (spec 0044): one
 * page of another person's library, placed by the same code as `/me/library`.
 * The ID only says whose library is meant; the database decides whether this
 * caller may read it, and a refusal is 404, never an empty page.
 */
export const GET = withV1({
  name: "profiles.library.get",
  auth: "bearer",
  input: {
    params: v1ProfileIdParamsSchema,
    query: v1ProfileLibraryQuerySchema,
  },
  handler: async ({ input, user }) => {
    const pageKey = libraryPageAt(input.query.path, input.query.type);
    if (pageKey === null) return v1Fail("not_found");
    return readProfileLibraryPage(
      user,
      input.params.profile,
      input.query,
      pageKey,
    );
  },
});
