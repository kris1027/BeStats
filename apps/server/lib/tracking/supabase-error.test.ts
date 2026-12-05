import { describe, expect, it } from "vitest";

import {
  classifyGameTrackingError,
  classifyMovieTrackingError,
  classifyTrackingError,
} from "./supabase-error";

/**
 * covers: spec 0007, AC-11, AC-12, AC-21
 *
 * The classifier is the one place a PostgREST error turns into something the
 * browser and the log may see, so it must read nothing but the code.
 */
describe("classifyTrackingError", () => {
  it.each(["PGRST301", "PGRST303"])(
    "asks the person to sign in again for the expired JWT code %s (AC-12)",
    (code) => {
      expect(classifyTrackingError({ code })).toEqual({
        error: "session_expired",
        outcome: "session_expired",
      });
    },
  );

  it("reports a refused Undo (P0002) as undo_expired (spec 0008, AC-6, AC-7)", () => {
    expect(classifyTrackingError({ code: "P0002" })).toEqual({
      error: "undo_expired",
      outcome: "undo_expired",
    });
  });

  it("reports a season function's list guard (22023) as invalid_input (spec 0011, AC-15)", () => {
    expect(classifyTrackingError({ code: "22023" })).toEqual({
      error: "invalid_input",
      outcome: "invalid_input",
    });
  });

  it("shows a policy refusal as a failed save but logs it as forbidden", () => {
    expect(classifyTrackingError({ code: "42501" })).toEqual({
      error: "write_failed",
      outcome: "forbidden",
    });
  });

  it.each([
    ["a check violation", { code: "23514" }],
    ["a null code", { code: null }],
    ["no code at all", {}],
  ])("treats %s as an ordinary db_error (AC-11)", (_, error) => {
    expect(classifyTrackingError(error)).toEqual({
      error: "write_failed",
      outcome: "db_error",
    });
  });

  it("returns only the two classes, never the raw message (AC-21)", () => {
    const classified = classifyTrackingError({
      code: "23514",
      message: "user-a movie 550 rating 11",
    } as { code: string });
    expect(JSON.stringify(classified)).not.toMatch(/user-a|550|11/);
  });
});

/** covers: prompts/movie-plan-watched-exclusive.md at v0.0.105, R5 */
describe("classifyMovieTrackingError", () => {
  it("reports rate_movie's BS001 as not_watched", () => {
    expect(classifyMovieTrackingError({ code: "BS001" })).toEqual({
      error: "not_watched",
      outcome: "not_watched",
    });
  });

  it("leaves BS001 out of the shared classifier", () => {
    expect(classifyTrackingError({ code: "BS001" })).toEqual({
      error: "write_failed",
      outcome: "db_error",
    });
  });

  it.each(["P0002", "PGRST301", "42501", "23514"])(
    "maps %s exactly as the shared classifier does",
    (code) => {
      expect(classifyMovieTrackingError({ code })).toEqual(
        classifyTrackingError({ code }),
      );
    },
  );
});

describe("classifyGameTrackingError (spec 0026, AC-15)", () => {
  it("reports rate_game's BS004 as not_started", () => {
    expect(classifyGameTrackingError({ code: "BS004" })).toEqual({
      error: "not_started",
      outcome: "not_started",
    });
  });

  it("shows the identity lock BS003 as a failed save, logged apart as identity_locked", () => {
    expect(classifyGameTrackingError({ code: "BS003" })).toEqual({
      error: "write_failed",
      outcome: "identity_locked",
    });
  });

  it("falls back to the shared classes for every other code", () => {
    expect(classifyGameTrackingError({ code: "P0002" })).toEqual(
      classifyTrackingError({ code: "P0002" }),
    );
    expect(classifyGameTrackingError({ code: "42501" })).toEqual(
      classifyTrackingError({ code: "42501" }),
    );
    expect(classifyGameTrackingError({})).toEqual(classifyTrackingError({}));
  });

  it("leaves BS004 and BS003 out of the shared classifier", () => {
    expect(classifyTrackingError({ code: "BS004" }).error).toBe("write_failed");
    expect(classifyTrackingError({ code: "BS003" }).outcome).not.toBe(
      "identity_locked",
    );
  });
});
