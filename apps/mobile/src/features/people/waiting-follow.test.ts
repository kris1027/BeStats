import {
  forgetWaitingFollow,
  rememberFollow,
  takeWaitingFollow,
} from "@/features/people/waiting-follow";

/**
 * covers: spec 0046, AC-5; AGENTS.md section 11 (a follow asked for by one user
 * is never sent for another).
 */
const ANNA = { by: "user-a", userId: "anna-id" };

beforeEach(() => forgetWaitingFollow());

it("hands the follow over once", () => {
  rememberFollow(ANNA);
  expect(takeWaitingFollow(ANNA)).toBe(true);
  expect(takeWaitingFollow(ANNA)).toBe(false);
});

it.each([
  ["another signed in user", { ...ANNA, by: "user-b" }],
  ["another person's page", { ...ANNA, userId: "bob-id" }],
])("gives nothing to %s, and forgets it", (_, asked) => {
  rememberFollow(ANNA);
  expect(takeWaitingFollow(asked)).toBe(false);
  expect(takeWaitingFollow(ANNA)).toBe(false);
});

it("keeps only the newest follow", () => {
  rememberFollow(ANNA);
  rememberFollow({ ...ANNA, userId: "bob-id" });
  expect(takeWaitingFollow({ ...ANNA, userId: "bob-id" })).toBe(true);
});
