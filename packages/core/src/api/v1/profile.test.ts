import { describe, expect, it } from "vitest";

import {
  PROFILE_ERROR_TO_V1,
  VISIBILITY_ERROR_TO_V1,
  v1ProfileBodySchema,
  v1ProfileSchema,
  v1ProfileWriteOkSchema,
  v1PromptDismissOkSchema,
  v1VisibilityBodySchema,
  v1VisibilityWriteOkSchema,
} from "./profile";

/** covers: spec 0035, API surface (`/me/profile`) */
describe("profile contracts", () => {
  it("trims a username and refuses what the web forms refuse", () => {
    expect(v1ProfileBodySchema.parse({ username: " tester " })).toEqual({
      username: "tester",
    });
    for (const username of ["a", "admin", "Admin", "émile", "x".repeat(31)]) {
      expect(v1ProfileBodySchema.safeParse({ username }).success).toBe(false);
    }
  });

  it("parses both write outcomes", () => {
    expect(v1ProfileWriteOkSchema.parse({ ok: true, changed: false })).toEqual({
      ok: true,
      changed: false,
    });
  });

  it("answers a taken name and the weekly limit as conflict", () => {
    expect(PROFILE_ERROR_TO_V1.username_taken).toBe("conflict");
    expect(PROFILE_ERROR_TO_V1.username_locked).toBe("conflict");
    expect(PROFILE_ERROR_TO_V1.unexpected).toBe("internal");
  });
});

/** covers: spec 0043, AC-9 to AC-11 */
describe("visibility contracts", () => {
  const profile = {
    username: "tester",
    usernameChangeableAt: null,
    visibility: "private",
    visibilityChosen: false,
    visibilityPromptDismissed: false,
  };

  it("needs the three visibility fields on a profile", () => {
    expect(v1ProfileSchema.parse(profile)).toEqual(profile);
    const { visibilityChosen: _, ...old } = profile;
    expect(v1ProfileSchema.safeParse(old).success).toBe(false);
  });

  it("takes public or private and nothing else", () => {
    expect(v1VisibilityBodySchema.parse({ visibility: "public" })).toEqual({
      visibility: "public",
    });
    for (const body of [
      {},
      { visibility: "friends" },
      { visibility: "public", visibility_chosen_at: "2026-01-01" },
    ]) {
      expect(v1VisibilityBodySchema.safeParse(body).success).toBe(false);
    }
  });

  it("parses both write answers", () => {
    expect(
      v1VisibilityWriteOkSchema.parse({ ok: true, visibility: "private" }),
    ).toEqual({ ok: true, visibility: "private" });
    expect(v1PromptDismissOkSchema.parse({ ok: true })).toEqual({ ok: true });
  });

  it("answers a missing username as conflict", () => {
    expect(VISIBILITY_ERROR_TO_V1.username_required).toBe("conflict");
    expect(VISIBILITY_ERROR_TO_V1.unexpected).toBe("internal");
  });
});
