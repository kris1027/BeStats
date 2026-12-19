import {
  v1PromptDismissOkSchema,
  v1VisibilityWriteOkSchema,
} from "@bestats/core/api/v1/profile";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTH,
  calls,
  errorOf,
  fakeClient,
  req,
  resetDb,
  setDbResult,
} from "../../../test-kit";

/**
 * covers: spec 0043, AC-10, AC-11. Supabase is the boundary: the routes call
 * `set_profile_visibility` and update the prompt flag with the caller's own
 * client; Postgres decides the rest (pgTAP 170 and 210).
 */
const verifyBearer = vi.fn();
vi.mock("@/lib/supabase/bearer", () => ({ verifyBearer }));

const { PUT: putVisibility } = await import("./route");
const { PUT: putPrompt } = await import("../visibility-prompt/route");

beforeEach(() => {
  resetDb();
  verifyBearer.mockResolvedValue({ userId: "user-a", client: fakeClient() });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const visibility = (body: unknown) =>
  putVisibility(
    req("/api/v1/me/profile/visibility", AUTH, { method: "PUT", body }),
    { params: Promise.resolve({}) },
  );
const dismiss = () =>
  putPrompt(
    req("/api/v1/me/profile/visibility-prompt", AUTH, { method: "PUT" }),
    { params: Promise.resolve({}) },
  );

describe("PUT /api/v1/me/profile/visibility", () => {
  it("saves the choice through set_profile_visibility and echoes it", async () => {
    const response = await visibility({ visibility: "public" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(v1VisibilityWriteOkSchema.parse(await response.json())).toEqual({
      ok: true,
      visibility: "public",
    });
    expect(calls).toEqual([
      {
        method: "rpc",
        args: ["set_profile_visibility", { p_visibility: "public" }],
      },
    ]);
  });

  it("succeeds again for the same value", async () => {
    expect((await visibility({ visibility: "private" })).status).toBe(200);
    expect((await visibility({ visibility: "private" })).status).toBe(200);
  });

  it("answers 409 username_required with no username yet (BS007)", async () => {
    setDbResult({ data: null, error: { code: "BS007" } });
    const error = await errorOf(await visibility({ visibility: "public" }));
    expect(error).toMatchObject({
      code: "conflict",
      reason: "username_required",
      message: "Choose a username first.",
    });
  });

  it("answers 500 for any other refusal", async () => {
    setDbResult({ data: null, error: { code: "XX000" } });
    expect((await visibility({ visibility: "public" })).status).toBe(500);
  });

  it("answers 400 for a bad body, calling nothing", async () => {
    for (const body of [
      {},
      { visibility: "friends" },
      { visibility: "public", visibility_chosen_at: null },
    ]) {
      expect((await visibility(body)).status).toBe(400);
    }
    expect(calls).toEqual([]);
  });

  it("answers 401 when the token does not verify", async () => {
    verifyBearer.mockResolvedValueOnce(null);
    expect((await visibility({ visibility: "public" })).status).toBe(401);
    expect(calls).toEqual([]);
  });

  it("answers 500, never a saved value, when the client throws", async () => {
    verifyBearer.mockResolvedValueOnce({
      userId: "user-a",
      client: {
        rpc: () => {
          throw new Error("socket hang up");
        },
      },
    });
    const response = await visibility({ visibility: "public" });
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("socket");
  });
});

describe("PUT /api/v1/me/profile/visibility-prompt", () => {
  it("sets the flag on the caller's own row only", async () => {
    setDbResult({ data: [{ user_id: "user-a" }], error: null });
    const response = await dismiss();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(v1PromptDismissOkSchema.parse(await response.json())).toEqual({
      ok: true,
    });
    expect(calls).toEqual([
      { method: "from", args: ["profiles"] },
      { method: "update", args: [{ visibility_prompt_dismissed: true }] },
      { method: "eq", args: ["user_id", "user-a"] },
      { method: "select", args: ["user_id"] },
    ]);
  });

  it("succeeds again once it is set", async () => {
    setDbResult({ data: [{ user_id: "user-a" }], error: null });
    expect((await dismiss()).status).toBe(200);
    expect((await dismiss()).status).toBe(200);
  });

  it("answers 409 username_required when no row was updated", async () => {
    setDbResult({ data: [], error: null });
    const error = await errorOf(await dismiss());
    expect(error).toMatchObject({
      code: "conflict",
      reason: "username_required",
    });
  });

  it("answers 500 when the update fails", async () => {
    setDbResult({ data: null, error: { code: "XX000" } });
    expect((await dismiss()).status).toBe(500);
  });

  it("answers 401 when the token does not verify", async () => {
    verifyBearer.mockResolvedValueOnce(null);
    expect((await dismiss()).status).toBe(401);
    expect(calls).toEqual([]);
  });

  it("takes the row from the token, never from a body", async () => {
    setDbResult({ data: [{ user_id: "user-b" }], error: null });
    verifyBearer.mockResolvedValueOnce({
      userId: "user-b",
      client: fakeClient(),
    });
    const response = await putPrompt(
      req("/api/v1/me/profile/visibility-prompt", AUTH, {
        method: "PUT",
        body: { user_id: "user-a" },
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(200);
    expect(calls).toContainEqual({ method: "eq", args: ["user_id", "user-b"] });
    expect(calls).not.toContainEqual({
      method: "eq",
      args: ["user_id", "user-a"],
    });
  });

  it("answers 500 when the client throws", async () => {
    verifyBearer.mockResolvedValueOnce({
      userId: "user-a",
      client: {
        from: () => {
          throw new Error("socket hang up");
        },
      },
    });
    expect((await dismiss()).status).toBe(500);
  });
});
