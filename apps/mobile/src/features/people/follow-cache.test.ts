import type {
  V1ListedPerson,
  V1PeoplePage,
  V1PersonProfile,
} from "@bestats/core/api/v1/people";
import {
  type InfiniteData,
  type QueryClient,
  QueryObserver,
} from "@tanstack/react-query";
import { waitFor } from "@testing-library/react-native";

import {
  approveCachedRequests,
  leaveLists,
  matchProfileToList,
  type OtherProfile,
  profileAfter,
  settleProfiles,
} from "@/features/people/follow-cache";
import { followKeys, peopleKeys } from "@/features/people/people";
import { deferred } from "@/test-utils/deferred";
import {
  ANNA,
  ANNA_BLOCKED,
  ANNA_ID,
  ANNA_PRIVATE,
} from "@/test-utils/people-fixtures";
import { testQueryClient } from "@/test-utils/title-harness";

/**
 * covers: spec 0046, Cached profile (AC-4, AC-7, AC-9, AC-10, AC-16); spec 0047,
 * Cached profile (AC-4, AC-5, AC-7, AC-9, AC-11).
 */
const BOB_ID = "22222222-2222-4222-8222-222222222222";
const annaKey = peopleKeys.profile("anna");
const ANNA_ROW: V1ListedPerson = { userId: ANNA_ID, username: "anna" };

let client: QueryClient;
beforeEach(() => {
  client = testQueryClient();
});
// Its cleanup timers would keep Jest open for five minutes.
afterEach(() => client.clear());
const cachedAnna = () => client.getQueryData<V1PersonProfile>(annaKey);

describe("profileAfter", () => {
  const PRIVATE_FULL: OtherProfile = {
    ...ANNA,
    visibility: "private",
    myFollow: "following",
  };

  it.each<
    [
      string,
      OtherProfile,
      Parameters<typeof profileAfter>[1],
      Parameters<typeof profileAfter>[2],
      Partial<OtherProfile>,
    ]
  >([
    [
      "a public follow",
      ANNA,
      "follow",
      "following",
      { myFollow: "following", followerCount: 13 },
    ],
    [
      "a request",
      ANNA_PRIVATE,
      "follow",
      "requested",
      { myFollow: "requested", followerCount: 12 },
    ],
    [
      "a public unfollow",
      { ...ANNA, myFollow: "following" },
      "unfollow",
      "done",
      { myFollow: "none", followerCount: 11 },
    ],
    [
      "a cancelled request",
      { ...ANNA_PRIVATE, myFollow: "requested" },
      "unfollow",
      "done",
      { myFollow: "none", followerCount: 12 },
    ],
    [
      "an approval",
      { ...ANNA, theirFollow: "requested" },
      "approve",
      "done",
      { theirFollow: "following", followingCount: 9 },
    ],
    [
      "an approval of a request taken back",
      { ...ANNA, theirFollow: "requested" },
      "approve",
      "gone",
      { theirFollow: "none", followingCount: 8 },
    ],
    [
      "a decline",
      { ...ANNA, theirFollow: "requested" },
      "decline",
      "done",
      { theirFollow: "none", followingCount: 8 },
    ],
    [
      "a decline of a request approved elsewhere",
      { ...ANNA, theirFollow: "requested" },
      "decline",
      "gone",
      { theirFollow: "following", followingCount: 9 },
    ],
    [
      "a removed follower",
      { ...ANNA, theirFollow: "following" },
      "remove",
      "done",
      { theirFollow: "none", followingCount: 7 },
    ],
  ])("settles %s", (_, before, action, outcome, change) => {
    expect(profileAfter(before, action, outcome)).toEqual({
      ...before,
      ...change,
    });
  });

  it.each<
    [
      string,
      OtherProfile,
      Parameters<typeof profileAfter>[1],
      Parameters<typeof profileAfter>[2],
    ]
  >([
    ["following someone seen as closed", ANNA_PRIVATE, "follow", "following"],
    ["a request to someone seen as open", ANNA, "follow", "requested"],
    ["leaving a private profile", PRIVATE_FULL, "unfollow", "done"],
    ["someone who cannot be followed", ANNA, "follow", "hidden"],
  ])("needs a lookup after %s", (_, before, action, outcome) => {
    expect(profileAfter(before, action, outcome)).toBeNull();
  });

  it("never counts below zero", () => {
    expect(
      profileAfter(
        { ...ANNA, myFollow: "following", followerCount: 0 },
        "unfollow",
        "done",
      )?.followerCount,
    ).toBe(0);
  });
});

describe("settleProfiles", () => {
  it("updates every name the person is cached under, and nobody else", async () => {
    const updatedAt = Date.now() - 120_000;
    client.setQueryData(annaKey, ANNA, { updatedAt });
    client.setQueryData(peopleKeys.profile("old_anna"), ANNA);
    const bob = { ...ANNA, userId: BOB_ID, username: "bob" };
    client.setQueryData(peopleKeys.profile("bob"), bob);
    await settleProfiles(client, ANNA_ROW, "follow", "following");
    expect(cachedAnna()).toMatchObject({ myFollow: "following" });
    expect(client.getQueryState(annaKey)?.dataUpdatedAt).toBe(updatedAt);
    expect(client.getQueryData(peopleKeys.profile("old_anna"))).toMatchObject({
      myFollow: "following",
    });
    expect(client.getQueryData(peopleKeys.profile("bob"))).toBe(bob);
  });

  it("drops the library with a private profile's access", async () => {
    client.setQueryData(annaKey, {
      ...ANNA,
      visibility: "private",
      myFollow: "following",
    });
    client.setQueryData([...peopleKeys.library(ANNA_ID), "tv"], "her shows");
    await settleProfiles(client, ANNA_ROW, "unfollow", "done");
    expect(cachedAnna()).toBeUndefined();
    expect(
      client.getQueriesData({ queryKey: peopleKeys.library(ANNA_ID) }),
    ).toEqual([]);
  });

  it("does not let an older read undo the write", async () => {
    client.setQueryData(annaKey, ANNA);
    const old = deferred<V1PersonProfile>();
    const read = client
      .fetchQuery({ queryKey: annaKey, queryFn: () => old.promise })
      .catch(() => {});
    await settleProfiles(client, ANNA_ROW, "follow", "following");
    old.settle(ANNA);
    await read;
    expect(cachedAnna()).toMatchObject({ myFollow: "following" });
  });
});

describe("settleProfiles, for what it cannot settle", () => {
  it("starts a first read again, since its answer may be older than the write", async () => {
    const answers = [deferred<V1PersonProfile>(), deferred<V1PersonProfile>()];
    let asked = 0;
    const observer = new QueryObserver<V1PersonProfile>(client, {
      queryKey: annaKey,
      queryFn: () => answers[asked++].promise,
    });
    const stop = observer.subscribe(() => {});
    await settleProfiles(client, ANNA_ROW, "follow", "following");
    expect(asked).toBe(2);
    answers[1].settle({ ...ANNA, myFollow: "following" });
    await waitFor(() => expect(cachedAnna()?.access).toBe("full"));
    answers[0].settle(ANNA);
    await Promise.resolve();
    expect(cachedAnna()).toMatchObject({ myFollow: "following" });
    stop();
  });

  it.each<[string, V1PersonProfile]>([
    ["your own profile", { ...ANNA, access: "self" }],
    ["someone you blocked", ANNA_BLOCKED],
  ])("leaves %s as it was", async (_, profile) => {
    client.setQueryData(annaKey, profile);
    await settleProfiles(client, ANNA_ROW, "unfollow", "done");
    expect(cachedAnna()).toEqual(profile);
  });
});

describe("settleProfiles, for a block · spec 0047", () => {
  const libraryKey = [...peopleKeys.library(ANNA_ID), "tv"];

  it("shows the blocked view under every cached name, and drops the library", async () => {
    client.setQueryData(annaKey, ANNA, { updatedAt: 1 });
    client.setQueryData(peopleKeys.profile("old_anna"), ANNA);
    const bob = { ...ANNA, userId: BOB_ID, username: "bob" };
    client.setQueryData(peopleKeys.profile("bob"), bob);
    client.setQueryData(libraryKey, "her shows");
    await settleProfiles(client, ANNA_ROW, "block", "done");
    expect(cachedAnna()).toEqual(ANNA_BLOCKED);
    expect(client.getQueryData(peopleKeys.profile("old_anna"))).toEqual(
      ANNA_BLOCKED,
    );
    expect(client.getQueryData(peopleKeys.profile("bob"))).toBe(bob);
    expect(client.getQueryState(libraryKey)).toBeUndefined();
    // As fresh as the answer, so Search does not look her up again.
    expect(client.getQueryState(annaKey)?.dataUpdatedAt).toBeGreaterThan(1);
  });

  it("replaces a lookup that failed", async () => {
    await client
      .fetchQuery({
        queryKey: annaKey,
        queryFn: () => Promise.reject(new Error("limit")),
        retry: false,
      })
      .catch(() => {});
    await settleProfiles(client, ANNA_ROW, "block", "done");
    expect(client.getQueryState(annaKey)).toMatchObject({
      status: "success",
      error: null,
      data: ANNA_BLOCKED,
    });
  });

  it("stops a first lookup still running, and asks no second time", async () => {
    const answer = deferred<V1PersonProfile>();
    const queryFn = jest.fn(() => answer.promise);
    const observer = new QueryObserver<V1PersonProfile>(client, {
      queryKey: annaKey,
      queryFn,
    });
    const stop = observer.subscribe(() => {});
    await settleProfiles(client, ANNA_ROW, "block", "done");
    answer.settle(ANNA);
    await Promise.resolve();
    expect(cachedAnna()).toEqual(ANNA_BLOCKED);
    expect(queryFn).toHaveBeenCalledTimes(1);
    stop();
  });

  it.each([
    ["a refused block", "block", "hidden", ANNA],
    ["an unblock", "unblock", "done", ANNA_BLOCKED],
  ] as const)(
    "looks up once more after %s",
    async (_, action, outcome, was) => {
      client.setQueryData(annaKey, was);
      client.setQueryData(libraryKey, "her shows");
      const queryFn = jest.fn(async () => ANNA_PRIVATE);
      const observer = new QueryObserver<V1PersonProfile>(client, {
        queryKey: annaKey,
        queryFn,
        staleTime: Number.POSITIVE_INFINITY,
      });
      const stop = observer.subscribe(() => {});
      await settleProfiles(client, ANNA_ROW, action, outcome);
      await waitFor(() => expect(cachedAnna()).toEqual(ANNA_PRIVATE));
      expect(queryFn).toHaveBeenCalledTimes(1);
      expect(client.getQueryState(libraryKey)).toBeUndefined();
      stop();
    },
  );
});

const BOB: V1ListedPerson = { userId: BOB_ID, username: "bob" };
const pages = (...people: V1ListedPerson[][]): InfiniteData<V1PeoplePage> => ({
  pages: people.map((row, index) => ({
    people: row,
    total: people.flat().length,
    page: index + 1,
    pageSize: 50,
    nextPage: index + 1 < people.length ? index + 2 : null,
  })),
  pageParams: people.map((_, index) => index + 1),
});

describe("leaveLists", () => {
  it("takes the person off and lowers every page's total", async () => {
    const key = followKeys.list("follow-requests");
    client.setQueryData(key, pages([BOB], [ANNA_ROW]));
    await leaveLists(client, ANNA_ID, "approve");
    const after = client.getQueryData<InfiniteData<V1PeoplePage>>(key);
    expect(after?.pages.map((page) => page.total)).toEqual([1, 1]);
    expect(after?.pages.flatMap((page) => page.people)).toEqual([BOB]);
  });

  it("does not let an older read of the list bring the person back", async () => {
    const queryKey = followKeys.list("followers");
    client.setQueryData(queryKey, pages([ANNA_ROW, BOB]));
    const old = deferred<InfiniteData<V1PeoplePage>>();
    const read = client
      .fetchQuery({ queryKey, queryFn: () => old.promise })
      .catch(() => {});
    await leaveLists(client, ANNA_ID, "remove");
    old.settle(pages([ANNA_ROW, BOB]));
    await read;
    const after = client.getQueryData<InfiniteData<V1PeoplePage>>(queryKey);
    expect(after?.pages[0]).toMatchObject({ people: [BOB], total: 1 });
  });

  it.each(["approve", "decline"] as const)(
    "lowers the waiting count on %s of someone on a page not loaded yet",
    async (action) => {
      const key = followKeys.list("follow-requests");
      const loaded = pages([BOB], [ANNA_ROW]);
      client.setQueryData(key, {
        pages: loaded.pages.slice(0, 1),
        pageParams: [1],
      });
      await leaveLists(client, ANNA_ID, action);
      const after = client.getQueryData<InfiniteData<V1PeoplePage>>(key);
      expect(after?.pages).toMatchObject([{ people: [BOB], total: 1 }]);
    },
  );

  it("keeps the waiting count when every page is loaded without them", async () => {
    const key = followKeys.list("follow-requests");
    const before = pages([BOB]);
    client.setQueryData(key, before);
    await leaveLists(client, ANNA_ID, "approve");
    expect(client.getQueryData(key)).toBe(before);
  });

  it("takes a blocked person off every list they are on · spec 0047, AC-5", async () => {
    const lists = [
      "following",
      "sent-requests",
      "follow-requests",
      "followers",
    ] as const;
    for (const list of lists) {
      client.setQueryData(followKeys.list(list), pages([ANNA_ROW, BOB]));
    }
    await leaveLists(client, ANNA_ID, "block");
    for (const list of lists) {
      expect(client.getQueryData(followKeys.list(list))).toMatchObject({
        pages: [{ people: [BOB], total: 1 }],
      });
    }
  });

  it("keeps the waiting count for a blocked person on no loaded page · spec 0047, AC-5", async () => {
    const key = followKeys.list("follow-requests");
    const before = { pages: pages([BOB], [ANNA_ROW]).pages.slice(0, 1) };
    client.setQueryData(key, before);
    await leaveLists(client, ANNA_ID, "block");
    expect(client.getQueryData(key)).toBe(before);
  });

  it("leaves a list alone that does not hold the person", async () => {
    const key = followKeys.list("followers");
    const before = pages([BOB]);
    client.setQueryData(key, before);
    await leaveLists(client, ANNA_ID, "remove");
    expect(client.getQueryData(key)).toBe(before);
  });
});

describe("approveCachedRequests · AC-16", () => {
  it("approves only the people who waited, and reloads the lists", async () => {
    client.setQueryData(annaKey, { ...ANNA, theirFollow: "requested" });
    client.setQueryData(followKeys.list("follow-requests"), pages([ANNA_ROW]));
    const stranger = { ...ANNA, userId: BOB_ID, username: "bob" };
    client.setQueryData(peopleKeys.profile("bob"), stranger);
    await approveCachedRequests(client);
    expect(client.getQueryData(peopleKeys.profile("bob"))).toBe(stranger);
    expect(cachedAnna()).toMatchObject({
      theirFollow: "following",
      followingCount: 9,
    });
    expect(
      client.getQueryState(followKeys.list("follow-requests"))?.isInvalidated,
    ).toBe(true);
  });

  it.each<[string, V1PersonProfile]>([
    ["waiting", { ...ANNA, theirFollow: "requested" }],
    ["not yet waiting", ANNA],
  ])(
    "does not let an older read bring a request back for someone %s",
    async (_, cached) => {
      client.setQueryData(annaKey, cached);
      const old = deferred<V1PersonProfile>();
      const read = client
        .fetchQuery({ queryKey: annaKey, queryFn: () => old.promise })
        .catch(() => {});
      await approveCachedRequests(client);
      old.settle({ ...ANNA, theirFollow: "requested" });
      await read;
      const profile = cachedAnna();
      expect(profile).toMatchObject({ access: "full" });
      expect(profile).not.toMatchObject({ theirFollow: "requested" });
    },
  );

  it("starts a first read again, since its answer may be older than the switch", async () => {
    const answers = [deferred<V1PersonProfile>(), deferred<V1PersonProfile>()];
    let asked = 0;
    const observer = new QueryObserver<V1PersonProfile>(client, {
      queryKey: annaKey,
      queryFn: () => answers[asked++].promise,
    });
    const stop = observer.subscribe(() => {});
    await approveCachedRequests(client);
    expect(asked).toBe(2);
    answers[0].settle({ ...ANNA, theirFollow: "requested" });
    answers[1].settle({ ...ANNA, theirFollow: "following" });
    await waitFor(() =>
      expect(cachedAnna()).toMatchObject({ theirFollow: "following" }),
    );
    stop();
  });
});

describe("matchProfileToList · AC-9", () => {
  it.each([
    ["follow-requests", { theirFollow: "requested" }],
    ["followers", { theirFollow: "following" }],
    ["following", { myFollow: "following" }],
    ["sent-requests", { myFollow: "requested" }],
  ] as const)("keeps a profile that agrees with %s", (list, state) => {
    client.setQueryData(annaKey, { ...ANNA, ...state });
    matchProfileToList(client, list, ANNA_ROW);
    expect(cachedAnna()).toBeDefined();
  });

  it.each([
    "follow-requests",
    "followers",
    "following",
    "sent-requests",
  ] as const)("drops one that disagrees with %s", (list) => {
    client.setQueryData(annaKey, ANNA);
    matchProfileToList(client, list, ANNA_ROW);
    expect(cachedAnna()).toBeUndefined();
  });

  it("opens the Blocked list's people on the blocked view · spec 0047, AC-11", () => {
    client.setQueryData(annaKey, ANNA_BLOCKED);
    matchProfileToList(client, "blocked", ANNA_ROW);
    expect(cachedAnna()).toEqual(ANNA_BLOCKED);
    client.setQueryData(annaKey, ANNA);
    matchProfileToList(client, "blocked", ANNA_ROW);
    expect(cachedAnna()).toBeUndefined();
  });

  it("drops a name that now belongs to someone else", () => {
    client.setQueryData(annaKey, {
      ...ANNA,
      userId: BOB_ID,
      theirFollow: "following",
    });
    matchProfileToList(client, "followers", ANNA_ROW);
    expect(cachedAnna()).toBeUndefined();
  });
});
