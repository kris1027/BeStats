import {
  v1PeoplePageSchema,
  v1PersonProfileSchema,
} from "@bestats/core/api/v1/people";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { ctx, errorOf, req, VERSION } from "./test-kit";

/**
 * covers: spec 0047, AC-5, AC-6, AC-7, AC-9, AC-11, AC-16, AC-17; AGENTS.md section
 * 11 (a block and a missing account get the same answer)
 *
 * The real block routes, functions and policies against the local Supabase
 * stack. Opt in through `pnpm api:local`. Every account is made here and
 * deleted at the end, since the pgTAP suite wants a clean seed.
 */
const blocked = await import("./me/blocked/route");
const blockOne = await import("./me/blocked/[userId]/route");
const following = await import("./me/following/route");
const followers = await import("./me/followers/route");
const requests = await import("./me/follow-requests/route");
const sent = await import("./me/sent-requests/route");
const followOne = await import("./me/following/[userId]/route");
const followerOne = await import("./me/followers/[userId]/route");
const requestOne = await import("./me/follow-requests/[userId]/route");
const lookup = await import("./profiles/[profile]/route");
const library = await import("./profiles/[profile]/library/route");
const accountDelete = await import("./me/account/delete/route");

const API_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

type Target = { id: string; username: string };
type Person = Target & { token: string; client: SupabaseClient };

const made: Person[] = [];
/** Nobody's: what a missing account answers. */
const NOBODY: Target = {
  id: "00000000-0000-4000-8000-00000000dead",
  username: "nobody_at_all",
};

/** An account as it is right after sign up: no username and no choice yet. */
async function register(name: string): Promise<Person> {
  const client = createClient(API_URL, KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const username = `${name}_${Date.now() % 1_000_000_000}`;
  const { data } = await client.auth.signUp({
    email: `${username}@example.test`,
    password: "a-throwaway-Passw0rd-for-tests",
  });
  if (!data.session || !data.user) throw new Error("sign up gave no session");
  const { id } = data.user;
  const person = { id, username, token: data.session.access_token, client };
  made.push(person);
  return person;
}

async function signUp(
  name: string,
  visibility: "public" | "private",
): Promise<Person> {
  const person = await register(name);
  const { id, username, client } = person;
  const named = await client.from("profiles").insert({ user_id: id, username });
  const chosen = await client.rpc("set_profile_visibility", {
    p_visibility: visibility,
  });
  if (named.error ?? chosen.error) throw new Error("the profile was not saved");
  return person;
}

const headers = (person: Person) => ({
  ...VERSION,
  Authorization: `Bearer ${person.token}`,
});
const as = (person: Person, userId: string) =>
  [req(`/api/v1/me/x/${userId}`, headers(person)), ctx({ userId })] as const;

const block = (me: Person, other: Target) => blockOne.PUT(...as(me, other.id));
const unblock = (me: Person, other: Target) =>
  blockOne.DELETE(...as(me, other.id));
const follow = (me: Person, other: Target) =>
  followOne.PUT(...as(me, other.id));

const unfollow = (me: Person, other: Target) =>
  followOne.DELETE(...as(me, other.id));
const removeFollower = (me: Person, other: Target) =>
  followerOne.DELETE(...as(me, other.id));
const approve = (me: Person, other: Target) =>
  requestOne.PUT(...as(me, other.id));
const decline = (me: Person, other: Target) =>
  requestOne.DELETE(...as(me, other.id));

const LISTS = {
  blocked: blocked.GET,
  following: following.GET,
  followers: followers.GET,
  requests: requests.GET,
  sent: sent.GET,
};

async function names(person: Person, which: keyof typeof LISTS) {
  const response = await LISTS[which](
    req("/api/v1/me/x?page=1", headers(person)),
    ctx(),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const body = await response.json();
  // Nothing beyond the contract, such as when somebody was blocked.
  expect(v1PeoplePageSchema.parse(body)).toEqual(body);
  return v1PeoplePageSchema.parse(body).people.map((one) => one.username);
}

const look = (viewer: Person, at: Target) =>
  lookup.GET(
    req(`/api/v1/profiles/${at.username}`, headers(viewer)),
    ctx({ profile: at.username }),
  );
const seen = async (viewer: Person, at: Target) =>
  v1PersonProfileSchema.parse(await (await look(viewer, at)).json());
const readLibrary = (viewer: Person, at: Target) =>
  library.GET(
    req(
      `/api/v1/profiles/${at.id}/library?type=movie&path=/watched&page=1`,
      headers(viewer),
    ),
    ctx({ profile: at.id }),
  );

let anna: Person;
let bea: Person;
let carl: Person;

beforeEach(async () => {
  [anna, bea, carl] = await Promise.all([
    signUp("blka", "public"),
    signUp("blkb", "public"),
    signUp("blkc", "public"),
  ]);
}, 30_000);

afterAll(async () => {
  for (const person of made) {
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

describe("a block", () => {
  it("ends the follows both ways, and an unblock restores none", async () => {
    await follow(anna, bea);
    await follow(bea, anna);
    expect(await names(anna, "followers")).toEqual([bea.username]);
    expect(await names(anna, "following")).toEqual([bea.username]);

    expect((await block(anna, bea)).status).toBe(200);
    // Twice is the same as once.
    expect((await block(anna, bea)).status).toBe(200);
    expect(await names(anna, "blocked")).toEqual([bea.username]);
    expect(await seen(anna, bea)).toMatchObject({ access: "blocked_by_you" });

    const nothingBetween = async () => {
      for (const person of [anna, bea]) {
        for (const which of ["followers", "following"] as const) {
          expect(await names(person, which), which).toEqual([]);
        }
      }
    };
    await nothingBetween();

    expect((await unblock(anna, bea)).status).toBe(200);
    expect((await unblock(anna, bea)).status).toBe(200);
    expect(await names(anna, "blocked")).toEqual([]);
    await nothingBetween();
    expect(await seen(anna, bea)).toMatchObject({
      access: "full",
      myFollow: "none",
      theirFollow: "none",
    });
  });

  it("ends the requests both ways, and an unblock restores none", async () => {
    const [dana, eve] = await Promise.all([
      signUp("blkd", "private"),
      signUp("blke", "private"),
    ]);
    await follow(dana, eve);
    await follow(eve, dana);
    expect(await names(dana, "requests")).toEqual([eve.username]);
    expect(await names(eve, "requests")).toEqual([dana.username]);

    await block(dana, eve);
    await unblock(dana, eve);
    for (const person of [dana, eve]) {
      for (const which of ["requests", "sent", "followers"] as const) {
        expect(await names(person, which), which).toEqual([]);
      }
    }
    expect(await seen(dana, eve)).toMatchObject({
      access: "limited",
      myFollow: "none",
      theirFollow: "none",
    });
  });

  it("gives the blocked person a missing account's answers", async () => {
    await block(anna, bea);
    const tries = { look, follow, block, readLibrary };
    for (const [name, attempt] of Object.entries(tries)) {
      const [real, missing] = [
        await attempt(bea, anna),
        await attempt(bea, NOBODY),
      ];
      expect(real.status, name).toBe(404);
      expect(missing.status, name).toBe(404);
      expect(await errorOf(real), name).toEqual(await errorOf(missing));
    }
    // These only end or answer what is there, and nothing is, so each says the
    // same for both, whether that is a success or a refusal.
    const others = { unblock, unfollow, removeFollower, decline, approve };
    for (const [name, attempt] of Object.entries(others)) {
      const [real, missing] = [
        await attempt(bea, anna),
        await attempt(bea, NOBODY),
      ];
      expect(real.status, name).toBe(name === "approve" ? 404 : 200);
      expect(missing.status, name).toBe(real.status);
      expect(await real.json(), name).toEqual(await missing.json());
    }
    expect(await names(bea, "blocked")).toEqual([]);
  });

  it("belongs to whoever made it", async () => {
    await block(anna, bea);
    expect(await names(carl, "blocked")).toEqual([]);
    for (const other of [carl, bea]) {
      expect((await unblock(other, bea)).status).toBe(200);
      expect((await unblock(other, anna)).status).toBe(200);
    }
    expect(await names(anna, "blocked")).toEqual([bea.username]);
    expect((await look(bea, anna)).status).toBe(404);

    // Nor can a client go around the routes to the table.
    const direct = await anna.client.from("user_blocks").select("*");
    expect(direct.error?.code).toBe("42501");
  });
});

it("needs no username and no visibility choice · AC-6", async () => {
  const nameless = await register("blkn");
  expect((await block(nameless, anna)).status).toBe(200);
  expect(await names(nameless, "blocked")).toEqual([anna.username]);
  expect((await unblock(nameless, anna)).status).toBe(200);
  expect(await names(nameless, "blocked")).toEqual([]);
});

it("lists the newest block first", async () => {
  await block(anna, bea);
  await block(anna, carl);
  expect(await names(anna, "blocked")).toEqual([carl.username, bea.username]);
});

it("refuses every block route without a token", async () => {
  const one = ctx({ userId: bea.id });
  const answers = [
    await blocked.GET(req("/api/v1/me/blocked", VERSION), ctx()),
    await blockOne.PUT(req("/api/v1/me/blocked/x", VERSION), one),
    await blockOne.DELETE(req("/api/v1/me/blocked/x", VERSION), one),
  ];
  expect(answers.map(({ status }) => status)).toEqual([401, 401, 401]);
});
