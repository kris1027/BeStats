import { describe, expect, it } from "vitest";

import { V1_ERROR_MESSAGES } from "../api/v1/errors";
import { FOLLOW_ERROR_TO_V1 } from "../api/v1/people";
import {
  BLOCK_COPY,
  BLOCK_QUESTIONS,
  FOLLOW_BUTTON,
  FOLLOW_COPY,
  FOLLOW_ERROR_MESSAGES,
  FOLLOW_QUESTIONS,
  followBadge,
} from "./follow";

/** covers: spec 0046, AC-6, AC-12, AC-14 */
describe("followBadge", () => {
  it.each([
    [undefined, null],
    [0, null],
    [1, "1"],
    [99, "99"],
    [100, "99+"],
  ])("shows %s waiting as %s", (waiting, badge) => {
    expect(followBadge(waiting)).toBe(badge);
  });
});

it("says how many wait only when someone does", () => {
  expect(FOLLOW_COPY.requestsSpoken(3)).toBe("Follow requests, 3 waiting");
  expect(FOLLOW_COPY.requestsSpoken(0)).toBe("Follow requests");
});

it("words the limit itself, never the shared line about a minute", () => {
  expect(FOLLOW_ERROR_TO_V1.follow_limit_reached).toBe("rate_limited");
  expect(FOLLOW_ERROR_MESSAGES.follow_limit_reached).not.toBe(
    V1_ERROR_MESSAGES.rate_limited,
  );
  expect(FOLLOW_ERROR_MESSAGES.follow_limit_reached).toContain("100");
});

it("has no refusal that names a decline", () => {
  const said = [
    ...Object.keys(FOLLOW_ERROR_TO_V1),
    ...Object.values(FOLLOW_ERROR_MESSAGES),
  ].join(" ");
  expect(said).not.toMatch(/declin/i);
});

/** covers: spec 0046, AC-20; spec 0047, AC-19: heard alone, a button still says about whom. */
it.each([
  ...Object.values(FOLLOW_BUTTON).map(({ spoken }) => spoken("anna")),
  FOLLOW_COPY.approveSpoken("anna"),
  FOLLOW_COPY.declineSpoken("anna"),
  FOLLOW_COPY.removeSpoken("anna"),
  FOLLOW_COPY.unfollowSpoken("anna"),
  FOLLOW_COPY.cancelSpoken("anna"),
  FOLLOW_COPY.approvedSpoken("anna"),
  FOLLOW_COPY.declinedSpoken("anna"),
  FOLLOW_COPY.removedSpoken("anna"),
  FOLLOW_COPY.unfollowedSpoken("anna"),
  FOLLOW_COPY.canceledSpoken("anna"),
  BLOCK_COPY.menuSpoken("anna"),
  BLOCK_COPY.unblockSpoken("anna"),
  BLOCK_COPY.blockedSpoken("anna"),
  BLOCK_COPY.unblockedSpoken("anna"),
  ...Object.values(FOLLOW_QUESTIONS).map((ask) => ask("anna").title),
  ...Object.values(BLOCK_QUESTIONS).map((ask) => ask("anna").title),
])("names the person in %j", (words) => {
  expect(words).toContain("anna");
});
