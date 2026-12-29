import type {
  V1ListedPerson,
  V1PeoplePage,
  V1PersonProfile,
} from "@bestats/core/api/v1/people";
import {
  hashKey,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import {
  followKeys,
  lookUpAgain,
  type PeopleListName,
  peopleKeys,
  profileQueries,
} from "@/features/people/people";

/** What a person can do about one other person. */
export type FollowAction =
  | "follow"
  | "unfollow"
  | "approve"
  | "decline"
  | "remove"
  | "block"
  | "unblock";

/**
 * What the server settled: the state a follow ended in, `done` for any other
 * action, `gone` for a request that was not waiting any more, and `hidden` for
 * a follow or a block of someone who cannot be found (specs 0046 and 0047,
 * Cached profile).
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

/** The four lists a follow either way can put someone on. */
const FOLLOW_LISTS: readonly PeopleListName[] = [
  "following",
  "sent-requests",
  "follow-requests",
  "followers",
];

type FollowRules = {
  /** `/api/v1/me/{list}/{userId}` and the method that asks for it. */
  route: { method: "PUT" | "DELETE"; list: PeopleListName };
  /** The lists it can change, which reload once it ends. */
  touches: readonly PeopleListName[];
  /** The lists a confirmed one takes the person off. */
  leaves: readonly PeopleListName[];
  /** The state it leaves, on the viewer's side or on the other person's. */
  change?: (outcome: FollowOutcome) => {
    myFollow?: FollowState;
    theirFollow?: FollowState;
  };
  /** What it does to cached profiles when it changes the whole view instead. */
  settle?: (
    client: QueryClient,
    person: V1ListedPerson,
    outcome: FollowOutcome,
  ) => Promise<void>;
  /** The refusals, by code or reason, that mean the person cannot be found. */
  hiddenBy?: readonly ("not_found" | "blocked_by_you")[];
  /** A confirmed one proves that a request waited, on a loaded page or not. */
  provesRequest?: boolean;
};

/**
 * Everything that differs between the actions (specs 0046 and 0047), in one
 * place. Block and unblock change a whole view, not a follow, so they `settle`
 * a cached profile where the others `change` it.
 */
export const FOLLOW_ACTIONS: Record<FollowAction, FollowRules> = {
  follow: {
    route: { method: "PUT", list: "following" },
    touches: ["following", "sent-requests"],
    leaves: [],
    change: (outcome) =>
      outcome === "following" || outcome === "requested"
        ? { myFollow: outcome }
        : {},
    hiddenBy: ["not_found", "blocked_by_you"],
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
    provesRequest: true,
  },
  decline: {
    route: { method: "DELETE", list: "follow-requests" },
    touches: ["follow-requests", "followers"],
    leaves: ["follow-requests"],
    // A request gone by then was approved on another device.
    change: (outcome) => ({
      theirFollow: outcome === "gone" ? "following" : "none",
    }),
    provesRequest: true,
  },
  remove: {
    route: { method: "DELETE", list: "followers" },
    touches: ["follow-requests", "followers"],
    leaves: ["followers"],
    change: () => ({ theirFollow: "none" }),
  },
  block: {
    route: { method: "PUT", list: "blocked" },
    touches: [...FOLLOW_LISTS, "blocked"],
    leaves: FOLLOW_LISTS,
    settle: (client, person, outcome) =>
      outcome === "done"
        ? showBlocked(client, person)
        : lookUpPerson(client, person),
    hiddenBy: ["not_found"],
  },
  unblock: {
    route: { method: "DELETE", list: "blocked" },
    touches: ["blocked"],
    leaves: ["blocked"],
    settle: lookUpPerson,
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
    ...FOLLOW_ACTIONS[action].change?.(outcome),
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
 * name it is keyed by (spec 0046, Cached profile). An action that changes the
 * whole view has a `settle` of its own (spec 0047, Cached profile).
 */
export async function settleProfiles(
  client: QueryClient,
  person: V1ListedPerson,
  action: FollowAction,
  outcome: FollowOutcome,
): Promise<void> {
  const { settle } = FOLLOW_ACTIONS[action];
  if (settle) return settle(client, person, outcome);
  return changeProfiles(
    client,
    (profile) => profile.userId === person.userId,
    (profile) => profileAfter(profile, action, outcome),
  );
}

/**
 * Every lookup this person is cached under, each once, with the name just used
 * first, cached or not.
 */
function personKeys(client: QueryClient, person: V1ListedPerson): QueryKey[] {
  const keys = [
    peopleKeys.profile(person.username),
    ...profileQueries(client).flatMap(({ queryKey, profile }) =>
      profile?.userId === person.userId ? [queryKey] : [],
    ),
  ];
  return [...new Map(keys.map((key) => [hashKey(key), key])).values()];
}

/**
 * The blocked view under every name the person is cached by, over whatever was
 * there, a failed or unanswered lookup included, so a block spends no lookup
 * and never ends on an error page (spec 0047, AC-4). It is as fresh as the
 * answer that confirmed it. Reads still running are stopped first, since theirs
 * may be from before the block, and the library goes after the view, so an open
 * page never reads it again.
 */
async function showBlocked(
  client: QueryClient,
  person: V1ListedPerson,
): Promise<void> {
  const keys = personKeys(client, person);
  const library = { queryKey: peopleKeys.library(person.userId) };
  await Promise.all([
    client.cancelQueries(library),
    ...keys.map((queryKey) => client.cancelQueries({ queryKey, exact: true })),
  ]);
  for (const queryKey of keys) {
    client.setQueryData<V1PersonProfile>(queryKey, {
      access: "blocked_by_you",
      userId: person.userId,
      username: person.username,
    });
  }
  client.removeQueries(library);
}

/**
 * Looks the person up again under every name they are cached by, after a refused
 * block or an unblock, since neither says what the viewer may see now (spec
 * 0047, Cached profile).
 */
async function lookUpPerson(
  client: QueryClient,
  person: V1ListedPerson,
): Promise<void> {
  client.removeQueries({ queryKey: peopleKeys.library(person.userId) });
  for (const queryKey of personKeys(client, person)) {
    void client.resetQueries({ queryKey, exact: true });
  }
}

/**
 * Takes a person off the lists a confirmed action ended, and lowers each total
 * in the same update, so the Account tab's badge is right even when the reload
 * after it fails (AC-10).
 *
 * A request can also be answered on the profile of someone whose page of the
 * list never loaded. The total counted them, so it falls too, but only while
 * pages remain: a list loaded to its end without them never did. Any action
 * that does not prove a request waited (`provesRequest`), such as a block, lowers
 * a total only for someone in the loaded pages, and the reload corrects the rest
 * (spec 0047, AC-5).
 */
export async function leaveLists(
  client: QueryClient,
  userId: string,
  action: FollowAction,
): Promise<void> {
  const { leaves, provesRequest } = FOLLOW_ACTIONS[action];
  for (const list of leaves) {
    const queryKey = followKeys.list(list);
    await client.cancelQueries({ queryKey, exact: true });
    client.setQueryData<InfiniteData<V1PeoplePage>>(queryKey, (data) => {
      const listed = data?.pages.some((page) =>
        page.people.some((person) => person.userId === userId),
      );
      const unloaded =
        provesRequest &&
        list === "follow-requests" &&
        data?.pages.at(-1)?.nextPage != null;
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

/** Whether a profile says what being on a list says (Cached profile). */
function agrees(list: PeopleListName, profile: V1PersonProfile): boolean {
  if (list === "blocked") return profile.access === "blocked_by_you";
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
  list: PeopleListName,
  person: V1ListedPerson,
): void {
  const cached = client.getQueryData<V1PersonProfile>(
    peopleKeys.profile(person.username),
  );
  if (!cached) return;
  if (cached.userId === person.userId && agrees(list, cached)) return;
  lookUpAgain(client, person);
}
