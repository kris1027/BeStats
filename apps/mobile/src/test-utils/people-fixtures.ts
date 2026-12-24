import type {
  V1PersonProfile,
  V1ProfileLibrary,
  V1ProfileLibraryEntry,
} from "@bestats/core/api/v1/people";

/** A person's ID, shared by the profile and library routes in tests. */
export const ANNA_ID = "11111111-1111-4111-8111-111111111111";

type View<A extends V1PersonProfile["access"]> = Extract<
  V1PersonProfile,
  { access: A }
>;

/** A public profile, as `GET /api/v1/profiles/{username}` answers (spec 0044). */
export const ANNA: View<"full"> = {
  access: "full",
  userId: ANNA_ID,
  username: "anna",
  visibility: "public",
  followerCount: 12,
  followingCount: 8,
  myFollow: "none",
  theirFollow: "none",
  moviesWatched: 120,
  episodesWatched: 2310,
  showsTracked: 41,
  gamesFinished: 9,
};

/** The same person gone private, with no tracking counts at all. */
export const ANNA_PRIVATE: View<"limited"> = {
  access: "limited",
  userId: ANNA_ID,
  username: "anna",
  visibility: "private",
  followerCount: 12,
  followingCount: 8,
  myFollow: "none",
  theirFollow: "none",
};

export const ANNA_BLOCKED: View<"blocked_by_you"> = {
  access: "blocked_by_you",
  userId: ANNA_ID,
  username: "anna",
};

/** One watched movie the owner scored 9. */
export const ANNA_MOVIE: V1ProfileLibraryEntry = {
  type: "movie",
  id: 603,
  path: "/movies/603",
  rating: 9,
  card: {
    kind: "title",
    name: "The Matrix",
    posterUrl: null,
    releaseDate: "1999-03-31",
  },
};

/** The path the app asks for one page of Anna's library. */
export function annaLibraryPath(type: string, path: string, page = 1) {
  const query = new URLSearchParams({ type, path, page: String(page) });
  return `/api/v1/profiles/${ANNA_ID}/library?${query}`;
}

/** One library answer, empty unless told otherwise. */
export function profileLibrary(
  type: V1ProfileLibrary["type"],
  path: string,
  entries: V1ProfileLibraryEntry[] = [],
  extra: Partial<V1ProfileLibrary> = {},
): V1ProfileLibrary {
  return {
    type,
    path,
    page: 1,
    pageSize: 24,
    entries,
    total: entries.length,
    failedCount: 0,
    capped: false,
    nextPage: null,
    ...extra,
  };
}
