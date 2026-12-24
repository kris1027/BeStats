import { AUTH_OUTCOME } from "@bestats/core/auth/messages";
import {
  AuthApiError,
  AuthPKCECodeVerifierMissingError,
  AuthSessionMissingError,
  AuthWeakPasswordError,
} from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import {
  classifyAccountDeleteError,
  classifyAuthError,
  classifyFollowError,
  classifyLookupError,
  classifyProfileWriteError,
  classifyVisibilityWriteError,
} from "./supabase-error";

describe("classifyAuthError", () => {
  it("treats a revoked session as expired, in the form the SDK actually returns", () => {
    // auth-js rewrites Auth's 403 `session_not_found` into this error, which
    // carries no code. Replaying a spent recovery cookie produces exactly this.
    expect(classifyAuthError(new AuthSessionMissingError())).toBe(
      AUTH_OUTCOME.sessionExpired,
    );
  });

  it("still maps the raw session_not_found code", () => {
    expect(
      classifyAuthError(
        new AuthApiError("Session not found", 403, "session_not_found"),
      ),
    ).toBe(AUTH_OUTCOME.sessionExpired);
  });

  it("treats a link opened in another browser as an invalid link", () => {
    // The SDK throws this before any request when the verifier cookie is
    // missing, which is what opening the email on a second device does.
    expect(classifyAuthError(new AuthPKCECodeVerifierMissingError())).toBe(
      AUTH_OUTCOME.invalidLink,
    );
  });

  it.each(["flow_state_not_found", "flow_state_expired", "bad_code_verifier"])(
    "treats the %s exchange refusal as an invalid link",
    (code) => {
      expect(classifyAuthError(new AuthApiError("refused", 400, code))).toBe(
        AUTH_OUTCOME.invalidLink,
      );
    },
  );

  it("keeps an unknown error unexpected", () => {
    expect(
      classifyAuthError(new AuthApiError("boom", 500, "unexpected_failure")),
    ).toBe(AUTH_OUTCOME.unexpected);
  });

  /*
   * covers: spec 0005, AC-18
   *
   * The local stack does not apply the rate limits, so these prove our side is
   * ready for the refusal the hosted project will send (feature 20).
   */
  it("treats a 429 as rate limited", () => {
    expect(
      classifyAuthError(
        new AuthApiError(
          "Request rate limit reached",
          429,
          "over_request_rate_limit",
        ),
      ),
    ).toBe(AUTH_OUTCOME.rateLimited);
  });

  it("treats the email send limit as rate limited", () => {
    expect(
      classifyAuthError(
        new AuthApiError(
          "Email rate limit exceeded",
          400,
          "over_email_send_rate_limit",
        ),
      ),
    ).toBe(AUTH_OUTCOME.rateLimited);
  });

  /*
   * covers: spec 0005, AC-9
   *
   * The breach refusal uses the Auth server's real wording, which never says
   * "pwned", so a regression to matching on the message fails here.
   */
  it("reads a breach from reasons, not from the message", () => {
    expect(
      classifyAuthError(
        new AuthWeakPasswordError(
          "Password is known to be weak and easy to guess, please choose a different one.",
          422,
          ["pwned"],
        ),
      ),
    ).toBe(AUTH_OUTCOME.passwordBreached);
  });

  it("treats a length refusal as too short", () => {
    expect(
      classifyAuthError(
        new AuthWeakPasswordError(
          "Password should be at least 8 characters.",
          422,
          ["length"],
        ),
      ),
    ).toBe(AUTH_OUTCOME.passwordTooShort);
  });
});

describe("classifyProfileWriteError", () => {
  it.each([
    ["the unique index", "23505", AUTH_OUTCOME.usernameTaken],
    ["a reserved name check", "23514", AUTH_OUTCOME.usernameTaken],
    ["the weekly lock", "BS002", AUTH_OUTCOME.usernameLocked],
    ["anything else", "08006", AUTH_OUTCOME.unexpected],
  ])("maps a refusal from %s", (_, code, outcome) => {
    expect(classifyProfileWriteError({ code })).toBe(outcome);
  });

  it("ignores the message, so only the code decides", () => {
    expect(
      classifyProfileWriteError({
        code: "P0001",
        message: "username_locked",
      } as {
        code: string;
      }),
    ).toBe(AUTH_OUTCOME.unexpected);
  });
});

/** covers: spec 0043, AC-10 */
describe("classifyVisibilityWriteError", () => {
  it.each([
    ["the missing username", "BS007", AUTH_OUTCOME.usernameRequired],
    ["anything else", "BS005", AUTH_OUTCOME.unexpected],
    ["no code", undefined, AUTH_OUTCOME.unexpected],
  ])("maps a refusal from %s", (_, code, outcome) => {
    expect(classifyVisibilityWriteError({ code })).toBe(outcome);
  });
});

/** covers: spec 0033, AC-12 */
describe("classifyAccountDeleteError", () => {
  it.each([
    ["an ended session", "42501", AUTH_OUTCOME.sessionExpired],
    ["anything else", "08006", AUTH_OUTCOME.unexpected],
    ["no code", undefined, AUTH_OUTCOME.unexpected],
  ])("maps a refusal from %s", (_, code, outcome) => {
    expect(classifyAccountDeleteError({ code })).toBe(outcome);
  });
});

/** covers: spec 0044, AC-14 */
describe("classifyLookupError", () => {
  it.each([
    ["the hourly cap", "BS009", "limit_reached"],
    ["anything else", "BS005", "failed"],
    ["no code", undefined, "failed"],
  ])("maps a refusal from %s", (_, code, outcome) => {
    expect(classifyLookupError({ code })).toBe(outcome);
  });
});

/** covers: spec 0046, AC-6, AC-18 */
describe("classifyFollowError", () => {
  it.each([
    ["a missing person", "BS005", "not_found"],
    ["the daily limit", "BS006", "follow_limit_reached"],
    ["no visibility choice", "BS007", "profile_not_ready"],
    ["the caller's own block", "BS008", "blocked_by_you"],
    ["anything else", "42501", "unexpected"],
    ["no code", undefined, "unexpected"],
  ])("maps a refusal from %s", (_, code, outcome) => {
    expect(classifyFollowError({ code })).toBe(outcome);
  });
});
