import {
  type V1PersonProfile,
  type V1ProfileLibrary,
  v1PersonProfileSchema,
  v1ProfileLibrarySchema,
} from "@bestats/core/api/v1/people";
import type { V1Visibility } from "@bestats/core/api/v1/profile";
import type { LibraryPath } from "@bestats/core/catalog/library-list";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import {
  type QueryClient,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { ApiError, apiRequest } from "@/lib/api";
import { PEOPLE_QUERY_KIND, PRIVATE_QUERY_ROOT } from "@/lib/query-client";

const ROOT = [PRIVATE_QUERY_ROOT, PEOPLE_QUERY_KIND] as const;

/**
 * Query keys of other people's profiles. They sit under the private root, so
 * sign out wipes them, and under the kind `shouldPersistQuery` keeps off the
 * disk (spec 0044; AGENTS.md section 11). A profile is keyed by the lower
 * cased username, so the search row and the page it opens share one lookup.
 */
export const peopleKeys = {
  profile: (username: string) =>
    [...ROOT, "profile", username.toLowerCase()] as const,
  library: (userId: string) => [...ROOT, "library", userId] as const,
  libraryPage: (userId: string, type: LibraryType, path: LibraryPath) =>
    [...ROOT, "library", userId, type, path] as const,
};

/**
 * The caller's own lists of people, named as their routes are: the four of
 * spec 0046, and whom they blocked (spec 0047).
 */
export type PeopleListName =
  | "following"
  | "followers"
  | "follow-requests"
  | "sent-requests"
  | "blocked";

/**
 * Query keys of the caller's own lists of people. They name other people, so they
 * sit beside `peopleKeys`: wiped at sign out and never saved to disk (AGENTS.md
 * section 11).
 */
export const followKeys = {
  list: (list: PeopleListName) => [...ROOT, "follows", list] as const,
};

/**
 * `GET /api/v1/profiles/{username}`: one person's profile as this user may see
 * it (spec 0044). Every call counts toward the hourly cap in the database, so
 * coming back online never repeats it by itself, and a refusal is never retried
 * (`lib/query-client.ts`).
 *
 * @param options.keep The profile page's: an answer already cached never goes
 *   stale, however long its row waited for the tap, so opening it spends no
 *   second lookup. Only a pull, Retry or lost access asks again.
 */
export function usePerson(
  username: string,
  enabled: boolean,
  options: { keep?: boolean } = {},
) {
  return useQuery({
    queryKey: peopleKeys.profile(username),
    queryFn: () =>
      apiRequest(
        `/api/v1/profiles/${encodeURIComponent(username)}`,
        v1PersonProfileSchema,
        { auth: true },
      ),
    enabled,
    refetchOnReconnect: false,
    ...(options.keep ? { staleTime: Number.POSITIVE_INFINITY } : {}),
  });
}

/**
 * `GET /api/v1/profiles/{userId}/library`: one of that person's library pages
 * with infinite scroll, asked for by route and type like `/me/library`, so
 * placement stays the server's (AGENTS.md section 9).
 */
export function usePersonLibrary(
  userId: string,
  type: LibraryType,
  path: LibraryPath,
) {
  return useInfiniteQuery({
    queryKey: peopleKeys.libraryPage(userId, type, path),
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({
        type,
        path,
        page: String(pageParam),
      });
      return apiRequest(
        `/api/v1/profiles/${userId}/library?${query}`,
        v1ProfileLibrarySchema,
        { auth: true },
      );
    },
    initialPageParam: 1,
    getNextPageParam: (last: V1ProfileLibrary) => last.nextPage ?? undefined,
  });
}

/**
 * Whether any page of someone's library loaded since their pages were last
 * dropped, which means access was real after the last check (spec 0044, AC-13).
 */
export function hasLoadedLibrary(client: QueryClient, userId: string): boolean {
  return client
    .getQueriesData({ queryKey: peopleKeys.library(userId) })
    .some(([, data]) => data !== undefined);
}

/**
 * Marks the caller's own profile pages old after a tracking write, so a
 * profile left open under a title page reloads its cards and scores and keeps
 * matching the Library tab (spec 0044, AC-6). The caller's ID comes from their
 * own cached profile: with none cached, no page of theirs is open. The lookup
 * itself is left alone, since each one counts toward the hourly cap.
 */
export function invalidateOwnProfileLibrary(client: QueryClient) {
  const own = ownProfiles(client)[0];
  return own
    ? client.invalidateQueries({
        queryKey: peopleKeys.library(own.profile.userId),
      })
    : Promise.resolve();
}

/**
 * Puts the visibility the server just confirmed on the caller's own cached
 * profile, so its badge never names the old one and no lookup is spent (spec
 * 0044, AC-5). The answer keeps its age: a newer one would beat the fresher
 * counts of `useProfileSummary` on the profile screen.
 */
export function setOwnProfileVisibility(
  client: QueryClient,
  visibility: V1Visibility,
) {
  for (const { queryKey, updatedAt, profile } of ownProfiles(client)) {
    client.setQueryData(queryKey, { ...profile, visibility }, { updatedAt });
  }
}

/** Every lookup in the cache, answered or not. */
export function profileQueries(client: QueryClient) {
  return client
    .getQueryCache()
    .findAll({ queryKey: [...ROOT, "profile"] })
    .map(({ queryKey, state }) => ({
      queryKey,
      updatedAt: state.dataUpdatedAt,
      fetching: state.fetchStatus === "fetching",
      profile: state.data as V1PersonProfile | undefined,
    }));
}

/** The caller's own cached lookups, known by the access the server gave. */
function ownProfiles(client: QueryClient) {
  return profileQueries(client).flatMap(({ queryKey, updatedAt, profile }) =>
    profile?.access === "self" ? [{ queryKey, updatedAt, profile }] : [],
  );
}

/**
 * Drops someone's library pages and their profile, for when this viewer's
 * access may have changed (spec 0044, AC-13; spec 0046, Cached profile). An
 * open page looks them up at once, from a skeleton; a closed one waits until
 * it opens, so no lookup is spent on a page nobody sees.
 */
export function lookUpAgain(
  client: QueryClient,
  person: { userId: string; username: string },
) {
  client.removeQueries({ queryKey: peopleKeys.library(person.userId) });
  void client.resetQueries({
    queryKey: peopleKeys.profile(person.username),
    exact: true,
  });
}

/** Why a lookup has nothing to show. */
export type PersonFailure = "not_found" | "limit" | "failed";

/**
 * Sorts a lookup's failure for the search row and the profile page alike, or
 * null while it waits or once it answered (spec 0044, AC-11, AC-12, AC-15). A
 * lookup paused offline with nothing loaded counts as failed, or its skeleton
 * would never end. Each caller draws its own panel: only the page offers Retry
 * at the cap.
 */
export function personFailure(
  person: Pick<
    ReturnType<typeof usePerson>,
    "error" | "isError" | "isPending" | "isPaused"
  >,
): PersonFailure | null {
  if (isNotFound(person.error)) return "not_found";
  if (isLookupLimit(person.error)) return "limit";
  return person.isError || (person.isPending && person.isPaused)
    ? "failed"
    : null;
}

/** True for the one answer every hidden or missing person gets. */
export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.code === "not_found";
}

/** True once the hourly lookup cap is reached (spec 0044, AC-15). */
function isLookupLimit(error: unknown): boolean {
  return error instanceof ApiError && error.code === "rate_limited";
}
