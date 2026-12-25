import { describe, expect, it } from "vitest";

import { type V1PersonProfile, v1PersonProfileSchema } from "../api/v1/people";
import {
  followsYou,
  PROFILE_PAGE_COPY,
  personBadge,
  personRowLabel,
  personSummary,
} from "./profile-page";

const identity = {
  userId: "11111111-1111-4111-8111-111111111111",
  username: "anna",
};
const limited: V1PersonProfile = {
  ...identity,
  access: "limited",
  visibility: "private",
  followerCount: 1,
  followingCount: 8,
  myFollow: "none",
  theirFollow: "none",
};
const full: V1PersonProfile = {
  ...limited,
  access: "full",
  visibility: "public",
  moviesWatched: 1,
  episodesWatched: 2310,
  showsTracked: 0,
  gamesFinished: 9,
};
const blocked: V1PersonProfile = { ...identity, access: "blocked_by_you" };

describe("a profile's spoken words · covers spec 0044 AC-2, AC-5, AC-9, AC-10", () => {
  it("reads every count of a full profile", () => {
    expect(personSummary(full)).toBe(
      "anna, Public, 1 follower, 8 following, 1 movie watched, 2,310 episodes watched, 0 shows tracked, 9 games finished",
    );
  });

  it("reads only what a private or blocked view shows", () => {
    expect(personSummary(limited)).toBe(
      "anna, Private, 1 follower, 8 following",
    );
    expect(personSummary(blocked)).toBe("anna");
    expect(personBadge(blocked)).toBeNull();
  });

  /** covers: spec 0046, AC-7 */
  it("says who follows you, and never calls a waiting request a follow", () => {
    const follower: V1PersonProfile = { ...limited, theirFollow: "following" };
    expect(personSummary(follower)).toBe(
      "anna, Private, Follows you, 1 follower, 8 following",
    );
    expect(followsYou({ ...limited, theirFollow: "requested" })).toBeNull();
    expect(followsYou(blocked)).toBeNull();
  });

  it("says You on your own row", () => {
    expect(personRowLabel(full)).toBe("anna, Public");
    expect(personRowLabel({ ...full, access: "self" })).toBe(
      "anna, Public, You",
    );
    // covers: spec 0047, AC-12
    expect(personRowLabel(blocked)).toBe("anna, Blocked");
  });

  it("uses fixtures the contract accepts", () => {
    for (const profile of [full, limited, blocked]) {
      expect(v1PersonProfileSchema.parse(profile)).toEqual(profile);
    }
  });
});

it("names the ceiling without saying whose list it is · covers AC-6", () => {
  expect(PROFILE_PAGE_COPY.checked(500, "tv")).toBe(
    "Checked the 500 most recent shows",
  );
});
