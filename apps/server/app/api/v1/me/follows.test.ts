import {
  v1FollowActionOkSchema,
  v1FollowOkSchema,
  v1PeoplePageSchema,
} from "@bestats/core/api/v1/people";
import { FOLLOW_ERROR_MESSAGES } from "@bestats/core/people/follow";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTH,
  calls,
  ctx,
  errorOf,
  fakeClient,
  req,
  resetDb,
  setDbResult,
  VERSION,
} from "../test-kit";

/**
 * covers: spec 0046, AC-2, AC-6, AC-9, AC-11, AC-12, AC-18; spec 0047, AC-7,
 * AC-16; AGENTS.md
 * section 11. The bearer check and the database client are the boundaries; what
 * the functions themselves decide runs in `follows.local.ts`.
 */
const verifyBearer = vi.fn();
vi.mock("@/lib/supabase/bearer", () => ({ verifyBearer }));

const following = await import("./following/route");
const followers = await import("./followers/route");
const requests = await import("./follow-requests/route");
const sent = await import("./sent-requests/route");
const followOne = await import("./following/[userId]/route");
const requestOne = await import("./follow-requests/[userId]/route");
const followerOne = await import("./followers/[userId]/route");
const blocked = await import("./blocked/route");
const blockOne = await import("./blocked/[userId]/route");

const ANNA = "11111111-1111-4111-8111-111111111111";

const LISTS = [
  ["following", following.GET, "my_following"],
  ["followers", followers.GET, "my_followers"],
  ["follow-requests", requests.GET, "my_follow_requests"],
  ["sent-requests", sent.GET, "my_sent_requests"],
  ["blocked", blocked.GET, "my_blocked"],
] as const;

const ACTIONS = [
  ["PUT following", followOne.PUT, "follow_user"],
  ["DELETE following", followOne.DELETE, "unfollow_user"],
  ["PUT follow-requests", requestOne.PUT, "approve_follow"],
  ["DELETE follow-requests", requestOne.DELETE, "decline_follow"],
  ["DELETE followers", followerOne.DELETE, "remove_follower"],
  ["PUT blocked", blockOne.PUT, "block_user"],
  ["DELETE blocked", blockOne.DELETE, "unblock_user"],
] as const;

type Action = (typeof ACTIONS)[number][1];

const act = (
  route: Action,
  userId = ANNA,
  headers: Record<string, string> = AUTH,
) => route(req(`/api/v1/me/x/${userId}`, headers), ctx({ userId }));

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetDb();
  verifyBearer.mockResolvedValue({ userId: "user-a", client: fakeClient() });
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.clearAllMocks();
  warn.mockRestore();
});

describe.each(LISTS)("GET /api/v1/me/%s", (name, GET, fn) => {
  const list = (query = "", headers: Record<string, string> = AUTH) =>
    GET(req(`/api/v1/me/${name}${query}`, headers), ctx());

  it("answers who, newest first, with nothing about when", async () => {
    setDbResult({
      data: [{ user_id: ANNA, username: "anna", list_position: 51 }],
      error: null,
      count: 51,
    });
    const response = await list("?page=2");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(v1PeoplePageSchema.parse(body)).toEqual(body);
    expect(body).toEqual({
      page: 2,
      pageSize: 50,
      people: [{ userId: ANNA, username: "anna" }],
      total: 51,
      nextPage: null,
    });
    // The function takes no owner, so no request can name one.
    expect(calls).toContainEqual({
      method: "rpc",
      args: [fn, {}, { count: "exact" }],
    });
    expect(calls).toContainEqual({ method: "range", args: [50, 99] });
    expect(calls).toContainEqual({
      method: "order",
      args: ["list_position", { ascending: true }],
    });
  });

  it("names the next page only while there is one", async () => {
    setDbResult({ data: [], error: null, count: 51 });
    expect((await (await list()).json()).nextPage).toBe(2);
    setDbResult({ data: [], error: null, count: 50 });
    expect((await (await list()).json()).nextPage).toBeNull();
  });

  it("answers a page past the end empty, with the real total", async () => {
    setDbResult(
      { data: null, error: { code: "PGRST103" } },
      { data: null, error: null, count: 3 },
    );
    expect(await (await list("?page=9")).json()).toMatchObject({
      people: [],
      total: 3,
      nextPage: null,
    });
  });

  it("fails on a refused read or a row with no name, never an empty list", async () => {
    setDbResult({ data: null, error: { code: "XX000" }, count: null });
    expect((await list()).status).toBe(500);
    setDbResult({
      data: [{ user_id: ANNA, username: null }],
      error: null,
      count: 1,
    });
    expect((await list()).status).toBe(500);
  });

  it("fails, and logs no one, when only the count past the end is refused", async () => {
    setDbResult(
      { data: null, error: { code: "PGRST103" } },
      { data: null, error: { code: "XX000", message: ANNA }, count: null },
    );
    expect((await list("?page=9")).status).toBe(500);
    expect(warn).toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(
      new RegExp(`${ANNA}|user-a|a\\.b\\.c`),
    );
  });

  it("answers 400 for a bad page and 401 without a token", async () => {
    expect((await list("?page=0")).status).toBe(400);
    verifyBearer.mockResolvedValue(null);
    expect((await list("", VERSION)).status).toBe(401);
    expect(calls).toEqual([]);
  });
});

describe.each(ACTIONS)("%s/{userId}", (_, route, fn) => {
  it("runs as the token's user, naming only the other person", async () => {
    setDbResult({ data: "following", error: null });
    const response = await act(route);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(
      v1FollowActionOkSchema.safeParse(await response.json()).success,
    ).toBe(true);
    expect(calls).toEqual([{ method: "rpc", args: [fn, { p_user_id: ANNA }] }]);
  });

  it("answers 400 for a bad ID and 401 without a token", async () => {
    expect((await act(route, "anna")).status).toBe(400);
    verifyBearer.mockResolvedValue(null);
    const refused = await act(route, ANNA, VERSION);
    expect(refused.status).toBe(401);
    expect(refused.headers.get("Cache-Control")).toBe("private, no-store");
    expect(calls).toEqual([]);
  });

  it("answers 500 for anything unknown, and logs no one", async () => {
    setDbResult({ data: null, error: { code: "XX000", message: ANNA } });
    const response = await act(route);
    expect(response.status).toBe(500);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(ANNA);
  });

  it("answers 500 when the database cannot be reached, and leaks nothing", async () => {
    const rpc = () => {
      throw new Error(`connect failed for ${ANNA}`);
    };
    verifyBearer.mockResolvedValue({ userId: "user-a", client: { rpc } });
    const response = await act(route);
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain(ANNA);
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(
      new RegExp(`${ANNA}|user-a|a\\.b\\.c`),
    );
  });
});

describe("PUT /api/v1/me/following/{userId}", () => {
  it.each(["following", "requested"])("answers %s as decided", async (data) => {
    setDbResult({ data, error: null });
    const body = await (await act(followOne.PUT)).json();
    expect(v1FollowOkSchema.parse(body)).toEqual({ ok: true, follow: data });
  });

  it("fails on a state it does not know, never a guess", async () => {
    setDbResult({ data: "none", error: null });
    expect((await act(followOne.PUT)).status).toBe(500);
  });

  it.each([
    ["BS005", 404, "not_found", "not_found"],
    ["BS006", 429, "rate_limited", "follow_limit_reached"],
    ["BS007", 409, "conflict", "profile_not_ready"],
    ["BS008", 409, "conflict", "blocked_by_you"],
  ] as const)("answers %s with %d", async (sqlstate, status, code, reason) => {
    setDbResult({ data: null, error: { code: sqlstate } });
    const response = await act(followOne.PUT);
    expect(response.status).toBe(status);
    expect(await errorOf(response)).toEqual({
      code,
      reason,
      message: FOLLOW_ERROR_MESSAGES[reason],
    });
  });
});

it.each([
  ["approve", requestOne.PUT],
  ["decline", requestOne.DELETE],
])("says a request is gone when there is none to %s", async (_, route) => {
  setDbResult({ data: null, error: { code: "BS005" } });
  const response = await act(route);
  expect(response.status).toBe(404);
  expect((await errorOf(response)).reason).toBe("request_gone");
});

it("answers one 404 for anyone who cannot be blocked · spec 0047, AC-7", async () => {
  setDbResult({ data: null, error: { code: "BS005" } });
  const response = await act(blockOne.PUT);
  expect(response.status).toBe(404);
  expect(await errorOf(response)).toEqual({
    code: "not_found",
    reason: "not_found",
    message: FOLLOW_ERROR_MESSAGES.not_found,
  });
});
