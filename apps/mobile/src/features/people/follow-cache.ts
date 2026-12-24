import type {
  V1ListedPerson,
  V1PeoplePage,
  V1PersonProfile,
} from "@bestats/core/api/v1/people";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import {
  type FollowList,
  followKeys,
  lookUpAgain,
  peopleKeys,
  profileQueries,
} from "@/features/people/people";

/** What a person can do about one other person. */
export type FollowAction =
  | "follow"
  | "unfollow"
  | "approve"
  | "decline"
  | "remove";

/**
 * What the server settled: the state a follow ended in, `done` for any other
 * action, `gone` for a request that was not waiting any more, and `hidden` for
 * a follow of someone who cannot be followed (spec 0046, Cached profile).
 */
export type FollowOutcome =
  | "following"
  | "requested"
  | "done"
  | "gone"
  | "hidden";

/** Another person's profile, the only kind with a follow either way. */
export type OtherProfile = Extract<
  V1PersonProfile,
  { access: "full" | "limited" }
>;

/** True for a profile that carries follows, never your own or one you blocked. */
export function isOtherProfile(
  profile: V1PersonProfile,
): profile is OtherProfile {
  return profile.access === "full" || profile.access === "limited";
}

type FollowState = OtherProfile["myFollow"];

type FollowRules = {
  /** `/api/v1/me/{list}/{userId}` and the method that asks for it. */
  route: { method: "PUT" | "DELETE"; list: FollowList };
  /** The lists it can change, which reload once it ends. */
  touches: readonly FollowList[];
  /** The lists a confirmed one takes the person off. */
  leaves: readonly FollowList[];
  /** The state it leaves, on the viewer's side or on the other person's. */
  change: (outcome: FollowOutcome) => {
    myFollow?: FollowState;
    theirFollow?: FollowState;
  };
};

/** Everything that differs between the actions (spec 0046), in one place. */
export const FOLLOW_ACTIONS: Record<FollowAction, FollowRules> = {
  follow: {
    route: { method: "PUT", list: "following" },
    touches: ["following", "sent-requests"],
    leaves: [],
    change: (outcome) =>
      outcome === "following" || outcome === "requested"
        ? { myFollow: outcome }
        : {},
  },
  unfollow: {
    route: { method: "DELETE", list: "following" },
    touches: ["following", "sent-requests"],
    leaves: ["following", "sent-requests"],
    change: () => ({ myFollow: "none" }),
  },
  approve: {
    route: { method: "PUT", list: "follow-requests" },
    touches: ["follow-requests", "followers"],
    leaves: ["follow-requests"],
    // A request gone by then was taken back.
    change: (outcome) => ({
      theirFollow: outcome === "gone" ? "none" : "following",
    }),
  },
  decline: {
    route: { method: "DELETE", list: "follow-requests" },
    touches: ["follow-requests", "followers"],
    leaves: ["follow-requests"],
    // A request gone by then was approved on another device.
    change: (outcome) => ({
      theirFollow: outcome === "gone" ? "following" : "none",
    }),
  },
  remove: {
    route: { method: "DELETE", list: "followers" },
    touches: ["follow-requests", "followers"],
    leaves: ["followers"],
    change: () => ({ theirFollow: "none" }),
  },
};

/** One count's move: only a follow that really started or ended counts. */
const moved = (before: FollowState, after: FollowState) =>
  Number(after === "following") - Number(before === "following");

/**
 * A cached profile after a settled action (spec 0046, Cached profile), or null
 * when only a new lookup can tell what this viewer may see now. The state is
 * always the one the server named, never worked out from a visibility.
 */
export function profileAfter(
  profile: OtherProfile,
  action: FollowAction,
  outcome: FollowOutcome,
): OtherProfile | null {
  const full = profile.access === "full";
  if (
    outcome === "hidden" ||
    (outcome === "following" && !full) ||
    (outcome === "requested" && full) ||
    (action === "unfollow" && full && profile.visibility === "private")
  ) {
    return null;
  }
  const next = {
    myFollow: profile.myFollow,
    theirFollow: profile.theirFollow,
    ...FOLLOW_ACTIONS[action].change(outcome),
  };
  return {
    ...profile,
    ...next,
    followerCount: Math.max(
      0,
      profile.followerCount + moved(profile.myFollow, next.myFollow),
    ),
    followingCount: Math.max(
      0,
      profile.followingCount + moved(profile.theirFollow, next.theirFollow),
    ),
  };
}

/**
 * Changes cached profiles after a confirmed write, with no lookup unless access
 * may have changed (AC-4). A read still running is stopped first, since its
 * answer may be from before the write; one with no answer yet could be anyone's,
 * so it starts again. The answer keeps its age, as `setOwnProfileVisibility`
 * does, and is read again after the stop, so a sign out or another write in
 * between is never overwritten.
 *
 * @param concerns Whose cached profiles the write is about.
 * @param change The profile after it, or null when only a new lookup can tell.
 */
async function changeProfiles(
  client: QueryClient,
  concerns: (profile: V1PersonProfile) => boolean,
  change: (profile: OtherProfile) => OtherProfile | null,
): Promise<void> {
  for (const { queryKey, fetching, profile } of profileQueries(client)) {
    if (profile === undefined) {
      if (fetching) void client.resetQueries({ queryKey, exact: true });
      continue;
    }
    if (!concerns(profile)) continue;
    await client.cancelQueries({ queryKey, exact: true });
    const state = client.getQueryState<V1PersonProfile>(queryKey);
    const current = state?.data;
    if (!current || !concerns(current) || !isOtherProfile(current)) continue;
    const next = change(current);
    if (next) {
      client.setQueryData(queryKey, next, { updatedAt: state.dataUpdatedAt });
    } else {
      lookUpAgain(client, current);
    }
  }
}

/**
 * Puts a settled action on every cached copy of that person's profile, whatever
 * name it is keyed by (spec 0046, Cached profile).
 */
export function settleProfiles(
  client: QueryClient,
  userId: string,
  action: FollowAction,
  outcome: FollowOutcome,
): Promise<void> {
  return changeProfiles(
    client,
    (profile) => profile.userId === userId,
    (profile) => profileAfter(profile, action, outcome),
  );
}

/**
 * Takes a person off the lists a confirmed action ended, and lowers each total
 * in the same update, so the Account tab's badge is right even when the reload
 * after it fails (AC-10).
 *
 * A request can also be answered on the profile of someone whose page of the
 * list never loaded. The total counted them, so it falls too, but only while
 * pages remain: a list loaded to its end without them never did. The other
 * lists keep their total, which no screen shows and an unfollow cannot place.
 */
export async function leaveLists(
  client: QueryClient,
  userId: string,
  action: FollowAction,
): Promise<void> {
  for (const list of FOLLOW_ACTIONS[action].leaves) {
    const queryKey = followKeys.list(list);
    await client.cancelQueries({ queryKey, exact: true });
    client.setQueryData<InfiniteData<V1PeoplePage>>(queryKey, (data) => {
      const listed = data?.pages.some((page) =>
        page.people.some((person) => person.userId === userId),
      );
      const unloaded =
        list === "follow-requests" && data?.pages.at(-1)?.nextPage != null;
      if (!data || !(listed || unloaded)) return data;
      return {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          people: page.people.filter((person) => person.userId !== userId),
          total: Math.max(0, page.total - 1),
        })),
      };
    });
  }
}

/** Marks the lists an action touches old, so they reload. */
export function reloadLists(client: QueryClient, action: FollowAction): void {
  for (const list of FOLLOW_ACTIONS[action].touches) {
    void client.invalidateQueries({ queryKey: followKeys.list(list) });
  }
}

/**
 * What going public does to the cache (spec 0046, AC-16): the database just
 * approved everyone who waited, so their cached profiles say so and the lists
 * reload. Every other person's running read is stopped, not only those of the
 * people known to wait, since an older answer may name a request this cache
 * never saw, and the page would keep its dead panel.
 */
export async function approveCachedRequests(
  client: QueryClient,
): Promise<void> {
  await changeProfiles(client, isOtherProfile, (profile) =>
    profile.theirFollow === "requested"
      ? profileAfter(profile, "approve", "done")
      : profile,
  );
  reloadLists(client, "approve");
}

/** What a list says about each person on it (spec 0046, Cached profile). */
function agrees(list: FollowList, profile: V1PersonProfile): boolean {
  if (!isOtherProfile(profile)) return false;
  switch (list) {
    case "follow-requests":
      return profile.theirFollow === "requested";
    case "followers":
      return profile.theirFollow === "following";
    case "following":
      return profile.myFollow === "following";
    case "sent-requests":
      return profile.myFollow === "requested";
  }
}

/**
 * Before a row opens a profile: the page keeps a cached answer however old it
 * is (spec 0044), so one that disagrees with the list is dropped, which costs a
 * lookup, and one that agrees costs none (AC-9).
 */
export function matchProfileToList(
  client: QueryClient,
  list: FollowList,
  person: V1ListedPerson,
): void {
  const cached = client.getQueryData<V1PersonProfile>(
    peopleKeys.profile(person.username),
  );
  if (!cached) return;
  if (cached.userId === person.userId && agrees(list, cached)) return;
  lookUpAgain(client, person);
}
