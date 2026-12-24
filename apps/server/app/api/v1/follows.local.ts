import {
  type V1PeoplePage,
  v1PeoplePageSchema,
  v1PersonProfileSchema,
} from "@bestats/core/api/v1/people";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ctx, errorOf, req, VERSION } from "./test-kit";

/**
 * covers: spec 0046, AC-2, AC-6, AC-10 to AC-12, AC-18, AC-19; AGENTS.md
 * section 11 (one user cannot read or answer for another)
 *
 * The real follow routes, functions and policies against the local Supabase
 * stack. Opt in through `pnpm api:local`. Every account is made here and
 * deleted at the end, since a client can never clear `user_follow_log` and the
 * pgTAP suite wants a clean seed.
 */
const following = await import("./me/following/route");
const followers = await import("./me/followers/route");
const requests = await import("./me/follow-requests/route");
const sent = await import("./me/sent-requests/route");
const followOne = await import("./me/following/[userId]/route");
const requestOne = await import("./me/follow-requests/[userId]/route");
const followerOne = await import("./me/followers/[userId]/route");
const lookup = await import("./profiles/[profile]/route");
const library = await import("./profiles/[profile]/library/route");
const accountDelete = await import("./me/account/delete/route");

const API_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

type Person = {
  id: string;
  username: string;
  token: string;
  client: SupabaseClient;
};
const people: Person[] = [];

async function signUp(
  name: string,
  visibility?: "public" | "private",
): Promise<Person> {
  const client = createClient(API_URL, KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const username = `${name}_${Date.now() % 1_000_000_000}`;
  const { data } = await client.auth.signUp({
    email: `${username}@example.test`,
    password: "a-throwaway-Passw0rd-for-tests",
  });
  if (!data.session || !data.user) throw new Error("sign up gave no session");
  const person = {
    id: data.user.id,
    username,
    token: data.session.access_token,
    client,
  };
  people.push(person);
  await must(client.from("profiles").insert({ user_id: person.id, username }));
  if (visibility) await choose(person, visibility);
  return person;
}

async function must<T>(query: PromiseLike<{ data: T; error: unknown }>) {
  const { data, error } = await query;
  if (error) throw new Error(`write failed: ${JSON.stringify(error)}`);
  return data;
}

const choose = (person: Person, visibility: "public" | "private") =>
  must(
    person.client.rpc("set_profile_visibility", { p_visibility: visibility }),
  );

const headers = (person: Person) => ({
  ...VERSION,
  Authorization: `Bearer ${person.token}`,
});

const as = (person: Person, userId: string) =>
  [req(`/api/v1/me/x/${userId}`, headers(person)), ctx({ userId })] as const;

const follow = (me: Person, other: { id: string }) =>
  followOne.PUT(...as(me, other.id));
const unfollow = (me: Person, other: Person) =>
  followOne.DELETE(...as(me, other.id));
const approve = (me: Person, other: Person) =>
  requestOne.PUT(...as(me, other.id));
const decline = (me: Person, other: Person) =>
  requestOne.DELETE(...as(me, other.id));
const remove = (me: Person, other: Person) =>
  followerOne.DELETE(...as(me, other.id));

const LISTS = {
  following: following.GET,
  followers: followers.GET,
  requests: requests.GET,
  sent: sent.GET,
};

async function list(
  person: Person,
  which: keyof typeof LISTS,
  page = 1,
): Promise<V1PeoplePage> {
  const response = await LISTS[which](
    req(`/api/v1/me/x?page=${page}`, headers(person)),
    ctx(),
  );
  expect(response.status).toBe(200);
  const body = await response.json();
  // Nothing beyond the contract, such as a position or a status.
  expect(v1PeoplePageSchema.parse(body)).toEqual(body);
  return body;
}

const names = async (person: Person, which: keyof typeof LISTS) =>
  (await list(person, which)).people.map((one) => one.username);

async function look(viewer: Person, at: Person) {
  const response = await lookup.GET(
    req(`/api/v1/profiles/${at.username}`, headers(viewer)),
    ctx({ profile: at.username }),
  );
  return response.status === 200
    ? v1PersonProfileSchema.parse(await response.json())
    : response.status;
}

const libraryStatus = async (viewer: Person, at: Person) =>
  (
    await library.GET(
      req(
        `/api/v1/profiles/${at.id}/library?type=movie&path=/watched&page=1`,
        headers(viewer),
      ),
      ctx({ profile: at.id }),
    )
  ).status;

let anna: Person;
let bea: Person;
let carl: Person;
let dana: Person;

beforeAll(async () => {
  [anna, bea, carl, dana] = await Promise.all([
    signUp("anna", "private"),
    signUp("bea", "private"),
    signUp("carl", "public"),
    signUp("dana", "private"),
  ]);
}, 30_000);

afterAll(async () => {
  for (const person of people) {
    const response = await accountDelete.POST(
      req("/api/v1/me/account/delete", headers(person), {
        method: "POST",
        body: { confirm: "DELETE" },
      }),
      ctx(),
    );
    expect(response.status).toBe(204);
  }
}, 30_000);

describe("a private profile", () => {
  it("gives stranger, waiting, declined and approved only what is theirs", async () => {
    // A stranger.
    expect(await look(anna, bea)).toMatchObject({
      access: "limited",
      myFollow: "none",
    });
    expect(await libraryStatus(anna, bea)).toBe(404);

    // Waiting: named as requested, and still shut out.
    expect(await (await follow(anna, bea)).json()).toEqual({
      ok: true,
      follow: "requested",
    });
    expect((await follow(dana, bea)).status).toBe(200);
    expect(await names(bea, "requests")).toEqual([
      dana.username,
      anna.username,
    ]);
    expect(await look(bea, anna)).toMatchObject({ theirFollow: "requested" });
    const waiting = await look(anna, bea);
    const waitingList = await list(anna, "sent");
    expect(await libraryStatus(anna, bea)).toBe(404);

    // Declined: every answer the sender gets is the one from before.
    expect((await decline(bea, anna)).status).toBe(200);
    expect(await look(anna, bea)).toEqual(waiting);
    expect(await list(anna, "sent")).toEqual(waitingList);
    expect(await (await follow(anna, bea)).json()).toEqual({
      ok: true,
      follow: "requested",
    });
    expect(await libraryStatus(anna, bea)).toBe(404);
    expect(await names(bea, "requests")).toEqual([dana.username]);

    // Approved.
    expect((await approve(bea, dana)).status).toBe(200);
    expect(await look(dana, bea)).toMatchObject({
      access: "full",
      myFollow: "following",
    });
    expect(await libraryStatus(dana, bea)).toBe(200);
    expect(await names(bea, "followers")).toEqual([dana.username]);
    expect(await names(dana, "following")).toEqual([bea.username]);

    // Removed, and out again.
    expect((await remove(bea, dana)).status).toBe(200);
    expect(await look(dana, bea)).toMatchObject({
      access: "limited",
      myFollow: "none",
    });
    expect(await libraryStatus(dana, bea)).toBe(404);
  });

  it("says a request is gone to the person asked, whichever way it went", async () => {
    await follow(dana, bea);
    await unfollow(dana, bea);
    const gone = await approve(bea, dana);
    expect(gone.status).toBe(404);
    expect((await errorOf(gone)).reason).toBe("request_gone");

    await follow(dana, bea);
    await approve(bea, dana);
    const late = await decline(bea, dana);
    expect(late.status).toBe(404);
    expect((await errorOf(late)).reason).toBe("request_gone");
    expect(await names(bea, "followers")).toEqual([dana.username]);
    await remove(bea, dana);
  });
});

it("lets nobody read or answer for someone else", async () => {
  await follow(dana, bea);
  // Carl tries Bea's request: it is not one of his, so nothing happens.
  expect((await approve(carl, dana)).status).toBe(404);
  expect((await decline(carl, dana)).status).toBe(200);
  expect((await remove(carl, dana)).status).toBe(200);
  expect((await unfollow(carl, bea)).status).toBe(200);
  expect(await names(bea, "requests")).toEqual([dana.username]);
  // The sender cannot approve their own request either.
  expect((await approve(dana, bea)).status).toBe(404);
  expect(await look(dana, bea)).toMatchObject({ access: "limited" });

  for (const which of ["following", "followers", "requests", "sent"] as const) {
    expect(await names(carl, which), which).toEqual([]);
  }
  // Nor can a client go around the routes to the table.
  const direct = await dana.client.from("user_follows").select("*");
  expect(direct.error?.code).toBe("42501");
  await unfollow(dana, bea);
});

it("follows a public profile at once, and ends in one call", async () => {
  expect(await (await follow(anna, carl)).json()).toEqual({
    ok: true,
    follow: "following",
  });
  expect(await look(anna, carl)).toMatchObject({
    myFollow: "following",
    followerCount: 1,
  });
  // Twice is the same as once.
  expect((await unfollow(anna, carl)).status).toBe(200);
  expect((await unfollow(anna, carl)).status).toBe(200);
  expect(await names(carl, "followers")).toEqual([]);
});

it("approves everyone waiting when the owner goes public", async () => {
  await follow(dana, bea);
  await choose(bea, "public");
  try {
    expect(await names(bea, "requests")).toEqual([]);
    expect(await names(bea, "followers")).toEqual([dana.username]);
  } finally {
    await choose(bea, "private");
    await remove(bea, dana);
  }
});

it("answers a block, no choice and a missing account with one 404", async () => {
  const unchosen = await signUp("nochoice");
  const blocker = await signUp("blocker", "public");
  await must(blocker.client.rpc("block_user", { p_user_id: anna.id }));
  const answers = await Promise.all(
    [unchosen, blocker, { id: "00000000-0000-4000-8000-00000000dead" }].map(
      async (other) => {
        const response = await follow(anna, other);
        return [response.status, await errorOf(response)] as const;
      },
    ),
  );
  expect(answers[0][0]).toBe(404);
  expect(answers[1]).toEqual(answers[0]);
  expect(answers[2]).toEqual(answers[0]);

  // The other way round, each says what the caller may know about themselves.
  expect((await errorOf(await follow(unchosen, carl))).reason).toBe(
    "profile_not_ready",
  );
  expect((await errorOf(await follow(blocker, anna))).reason).toBe(
    "blocked_by_you",
  );
});

it("counts a list past one page, and one past its end", async () => {
  const fans = await Promise.all(
    Array.from({ length: 51 }, (_, i) => signUp(`fan${i}`, "private")),
  );
  for (const fan of fans) await follow(fan, carl);
  const first = await list(carl, "followers");
  const second = await list(carl, "followers", 2);
  expect(first).toMatchObject({ total: 51, nextPage: 2 });
  expect(first.people).toHaveLength(50);
  expect(second).toMatchObject({ total: 51, nextPage: null });
  // Newest first, with nobody twice or missing across the two.
  expect([...first.people, ...second.people].map((one) => one.userId)).toEqual(
    fans.map((fan) => fan.id).reverse(),
  );
  expect(await list(carl, "followers", 9)).toMatchObject({
    people: [],
    total: 51,
    nextPage: null,
  });
}, 60_000);

it("refuses the 101st new follow in a day, and writes nothing", async () => {
  const eager = await signUp("eager", "private");
  for (let sentSoFar = 0; sentSoFar < 100; sentSoFar += 1) {
    expect((await follow(eager, carl)).status).toBe(200);
    await unfollow(eager, carl);
  }
  const refused = await follow(eager, carl);
  expect(refused.status).toBe(429);
  expect((await errorOf(refused)).reason).toBe("follow_limit_reached");
  expect(await names(eager, "following")).toEqual([]);
}, 60_000);
