import { describe, expect, it } from "vitest";

import { failure, fromZodError } from "./action-state";
import {
  AUTH_MESSAGES,
  AUTH_OUTCOME,
  authMessage,
  RESEND_REQUESTED_MESSAGE,
  RESET_REQUESTED_MESSAGE,
  SIGN_IN_NOTICE,
  SIGN_IN_NOTICES,
  signedInAs,
  signInNoticeCopy,
} from "./messages";
import { signInSchema } from "./schemas";

/**
 * covers: spec 0005, AC-2, AC-5, AC-7, AC-19
 *
 * The neutrality guarantee is a property of the copy, so this is where it can
 * actually be checked. A message that names the address, or says "no account
 * with that email", turns the form into a membership lookup tool, and that
 * regression arrives as a well meaning copy edit, not as a code change.
 */
describe("neutral wording (AC-2, AC-5, AC-7)", () => {
  it("gives one message for a wrong password and an unknown address", () => {
    // They are the same outcome by construction: there is no second code for
    // an unknown address, so no branch can ever tell them apart.
    expect(authMessage(AUTH_OUTCOME.invalidCredentials)).toBe(
      AUTH_MESSAGES[AUTH_OUTCOME.invalidCredentials],
    );
  });

  it.each([
    ["invalid credentials", AUTH_MESSAGES[AUTH_OUTCOME.invalidCredentials]],
    ["reset requested", RESET_REQUESTED_MESSAGE],
    ["resend requested", RESEND_REQUESTED_MESSAGE],
  ])("the %s message reveals nothing about the address", (_name, message) => {
    expect(message).not.toMatch(/\bno account\b/i);
    expect(message).not.toMatch(/\balready (registered|exists|taken)\b/i);
    expect(message).not.toMatch(/\bnot found\b/i);
    expect(message).not.toMatch(/@/);
  });

  it("phrases both confirmations conditionally, so neither claims a message was sent", () => {
    // For an address with no account none was sent. "If" keeps it true.
    expect(RESET_REQUESTED_MESSAGE.toLowerCase()).toContain("if that address");
    expect(RESEND_REQUESTED_MESSAGE.toLowerCase()).toContain("if that address");
  });

  it("names neither the address nor the field at fault on a failed sign in", () => {
    const state = failure(AUTH_OUTCOME.invalidCredentials);
    expect(state.fieldErrors).toBeUndefined();
    expect(state.message).not.toMatch(/password|email/i);
  });
});

describe("failure()", () => {
  it("marks every field it is given with the same message", () => {
    const state = failure(AUTH_OUTCOME.passwordTooShort, ["password"]);
    expect(state.status).toBe("error");
    expect(state.fieldErrors?.password).toBe(state.message);
    expect(state.outcome).toBe(AUTH_OUTCOME.passwordTooShort);
  });

  it("takes its copy from the message table, never from the caller", () => {
    for (const outcome of Object.values(AUTH_OUTCOME)) {
      expect(failure(outcome).message).toBe(AUTH_MESSAGES[outcome]);
    }
  });
});

describe("fromZodError()", () => {
  it("attaches one message per offending field", () => {
    const result = signInSchema.safeParse({ email: "nope", password: "" });
    expect(result.success).toBe(false);
    if (result.success) return;

    const state = fromZodError(result.error);
    expect(state.status).toBe("error");
    expect(state.fieldErrors?.email).toBeDefined();
    expect(state.fieldErrors?.password).toBeDefined();
  });

  it("keeps only the first issue per field", () => {
    const result = signInSchema.safeParse({ email: "", password: "" });
    if (result.success) return;

    const state = fromZodError(result.error);
    // One string, not a joined list: three messages under one input is noise.
    expect(typeof state.fieldErrors?.email).toBe("string");
  });
});

/**
 * covers: spec 0005, AC-8
 *
 * `/sign-in?notice=` is a public link anyone can hand out, so the query string
 * carries only a key and the copy comes from this table. These pin the table
 * to the keys the actions emit, so a renamed key cannot leave a reset landing
 * on a bare sign in page.
 */
describe("sign in notices (AC-8)", () => {
  it("has copy for every key an action can send", () => {
    for (const key of Object.values(SIGN_IN_NOTICE)) {
      expect(SIGN_IN_NOTICES[key]).toEqual(expect.any(String));
      expect(SIGN_IN_NOTICES[key].length).toBeGreaterThan(0);
    }
  });

  it("uses keys that survive a query string unencoded", () => {
    for (const key of Object.values(SIGN_IN_NOTICE)) {
      expect(encodeURIComponent(key)).toBe(key);
    }
  });

  it("tells the person to sign in with the new password after a reset", () => {
    const copy = SIGN_IN_NOTICES[SIGN_IN_NOTICE.passwordReset];
    expect(copy).toMatch(/new password/i);
    expect(copy).toMatch(/sign in/i);
  });

  it("looks up a known key from the query string", () => {
    expect(signInNoticeCopy(SIGN_IN_NOTICE.passwordReset)).toBe(
      SIGN_IN_NOTICES[SIGN_IN_NOTICE.passwordReset],
    );
  });

  it.each([
    undefined,
    "",
    "nope",
    "toString",
    "constructor",
    "__proto__",
    ["password-reset"],
  ])("refuses %j, including inherited names", (code) => {
    expect(signInNoticeCopy(code)).toBeNull();
  });
});

describe("signedInAs", () => {
  it("names the caller's own address", () => {
    expect(signedInAs("a@example.test")).toBe("Signed in as a@example.test");
  });

  it("reads plainly when the session has no address", () => {
    expect(signedInAs(undefined)).toBe("Signed in");
  });
});

describe("change password copy", () => {
  it("states the length the new password rule checks", async () => {
    const { CHANGE_PASSWORD_COPY } = await import("./messages");
    const { MINIMUM_PASSWORD_LENGTH } = await import("./schemas");
    expect(CHANGE_PASSWORD_COPY.description).toContain(
      `at least ${MINIMUM_PASSWORD_LENGTH} characters`,
    );
  });
});

describe("visibility options", () => {
  it("lists Public then Private with the copy each screen draws", async () => {
    const { VISIBILITY_COPY, VISIBILITY_OPTIONS } = await import("./messages");
    expect(VISIBILITY_OPTIONS.map((option) => option.value)).toEqual([
      "public",
      "private",
    ]);
    expect(VISIBILITY_OPTIONS[0]).toEqual({
      value: "public",
      label: VISIBILITY_COPY.publicLabel,
      hint: VISIBILITY_COPY.publicHint,
      choose: VISIBILITY_COPY.makePublic,
    });
    expect(VISIBILITY_OPTIONS[1]).toEqual({
      value: "private",
      label: VISIBILITY_COPY.privateLabel,
      hint: VISIBILITY_COPY.privateHint,
      choose: VISIBILITY_COPY.keepPrivate,
    });
  });

  it("finds the option for a stored value", async () => {
    const { VISIBILITY_OPTIONS, visibilityOption } = await import("./messages");
    expect(visibilityOption("public")).toBe(VISIBILITY_OPTIONS[0]);
    expect(visibilityOption("private")).toBe(VISIBILITY_OPTIONS[1]);
  });
});
