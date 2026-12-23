import { v1ProfileSummarySchema } from "@bestats/core/api/v1/people";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTH,
  calls,
  fakeClient,
  req,
  resetDb,
  setDbResult,
  VERSION,
} from "../../../test-kit";

/**
 * covers: spec 0045, AC-2, AC-10. Supabase is the boundary; `my_profile()`'s
 * own rules are proven in `supabase/tests/260-my-profile.test.sql`.
 */
const verifyBearer = vi.fn();
vi.mock("@/lib/supabase/bearer", () => ({ verifyBearer }));

const { GET } = await import("./route");

const ROW = {
  user_id: "user-a",
  username: "tester_one",
  access: "self",
  visibility: "public",
  follower_count: 1,
  following_count: 12,
  my_follow: "none",
  their_follow: "none",
  movies_watched: 2,
  episodes_watched: 1234,
  shows_tracked: 8,
  games_finished: 0,
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetDb();
  verifyBearer.mockResolvedValue({ userId: "user-a", client: fakeClient() });
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const get = (headers: Record<string, string> = AUTH) =>
  GET(req("/api/v1/me/profile/summary", headers), {
    params: Promise.resolve({}),
  });

describe("GET /api/v1/me/profile/summary", () => {
  it("answers the six counts and nothing else, private and uncached", async () => {
    setDbResult({ data: ROW, error: null });
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(body).toEqual({
      followerCount: 1,
      followingCount: 12,
      moviesWatched: 2,
      episodesWatched: 1234,
      showsTracked: 8,
      gamesFinished: 0,
    });
    expect(v1ProfileSummarySchema.parse(body)).toEqual(body);
  });

  it("asks for the caller with no argument a client could set", async () => {
    setDbResult({ data: ROW, error: null });
    await get();
    const rpc = calls.filter((call) => call.method === "rpc");
    expect(rpc).toHaveLength(1);
    expect(rpc[0].args.filter((arg) => arg !== undefined)).toEqual([
      "my_profile",
    ]);
  });

  it("answers 401 when the token does not verify, reading nothing", async () => {
    verifyBearer.mockResolvedValueOnce(null);
    expect((await get()).status).toBe(401);
    expect(calls).toEqual([]);
  });

  it("answers 401 with no token at all, private and reading nothing", async () => {
    verifyBearer.mockImplementationOnce(
      (
        await vi.importActual<typeof import("@/lib/supabase/bearer")>(
          "@/lib/supabase/bearer",
        )
      ).verifyBearer,
    );
    const response = await get(VERSION);
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("unauthenticated");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(calls).toEqual([]);
  });

  it("answers 500 when the client itself throws", async () => {
    verifyBearer.mockResolvedValueOnce({
      userId: "user-a",
      client: {
        rpc: () => {
          throw new Error("socket closed for a.b.c");
        },
      },
    });
    const response = await get();
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("socket closed");
    expect(warn.mock.calls.flat().join(" ")).not.toContain("a.b.c");
  });

  it("answers 404 when the caller has no profile row", async () => {
    setDbResult({ data: null, error: null });
    const response = await get();
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("not_found");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it.each([
    ["the read fails", { data: null, error: { code: "XX000" } }],
    [
      "a count is null",
      { data: { ...ROW, games_finished: null }, error: null },
    ],
    [
      "a count is negative",
      { data: { ...ROW, shows_tracked: -1 }, error: null },
    ],
    [
      "the row is not the caller's own view",
      { data: { ...ROW, access: "full" }, error: null },
    ],
  ])("answers 500, never zeros, when %s", async (_, result) => {
    setDbResult(result);
    const response = await get();
    expect(response.status).toBe(500);
    expect((await response.json()).error.code).toBe("internal");
  });

  it("logs the outcome only, never the token or a count", async () => {
    setDbResult({ data: { ...ROW, access: "full" }, error: null });
    await get();
    const lines = warn.mock.calls.flat().join(" ");
    expect(lines).toContain("me.profile.summary");
    expect(lines).not.toContain("1234");
    expect(lines).not.toContain(AUTH.Authorization ?? "Bearer");
  });
});
