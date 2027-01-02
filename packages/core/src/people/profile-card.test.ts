import { describe, expect, it } from "vitest";

import { v1ProfileSummarySchema } from "../api/v1/people";
import {
  hasTrackedNothing,
  profileBadge,
  profileCardSummary,
} from "./profile-card";

const COUNTS = {
  followerCount: 1,
  followingCount: 12,
  moviesWatched: 1,
  episodesWatched: 12_345,
  showsTracked: 0,
  gamesFinished: 1,
};

describe("profileBadge · covers spec 0045 AC-3", () => {
  it("names a chosen visibility and says when none was chosen", () => {
    const badge = (visibility: "public" | "private", visibilityChosen = true) =>
      profileBadge({ visibility, visibilityChosen });
    expect(badge("public")).toBe("Public");
    expect(badge("private")).toBe("Private");
    expect(badge("private", false)).toBe("Not shared yet");
  });
});

describe("hasTrackedNothing · covers spec 0045 AC-5", () => {
  const none = {
    followerCount: 2,
    followingCount: 3,
    moviesWatched: 0,
    episodesWatched: 0,
    showsTracked: 0,
    gamesFinished: 0,
  };

  it("ignores follows and turns false on any tracked count", () => {
    expect(hasTrackedNothing(none)).toBe(true);
    for (const key of [
      "moviesWatched",
      "episodesWatched",
      "showsTracked",
      "gamesFinished",
    ]) {
      expect(hasTrackedNothing({ ...none, [key]: 1 })).toBe(false);
    }
  });
});

describe("profileCardSummary · covers spec 0045 AC-9", () => {
  const card = { username: "kris", badge: "Public" };

  it("reads every count whole, in card order, one or many", () => {
    expect(
      profileCardSummary({ ...card, state: { kind: "ready", counts: COUNTS } }),
    ).toBe(
      "kris, Public, 1 follower, 12 following, 1 movie watched, 12,345 episodes watched, 0 shows tracked, 1 game finished",
    );
  });

  it("says movies, shows and episodes in the plural or singular they need", () => {
    const counts = {
      followerCount: 2,
      followingCount: 1,
      moviesWatched: 0,
      episodesWatched: 1,
      showsTracked: 1,
      gamesFinished: 2,
    };
    expect(
      profileCardSummary({ ...card, state: { kind: "ready", counts } }),
    ).toBe(
      "kris, Public, 2 followers, 1 following, 0 movies watched, 1 episode watched, 1 show tracked, 2 games finished",
    );
  });

  it("says it is loading or failed, never a zero", () => {
    expect(profileCardSummary({ ...card, state: { kind: "loading" } })).toBe(
      "kris, Public, Loading counts",
    );
    expect(profileCardSummary({ ...card, state: { kind: "error" } })).toBe(
      "kris, Public, Couldn't load your counts",
    );
    // covers: spec 0048, AC-8
    expect(
      profileCardSummary({ ...card, state: { kind: "error", message: "Why" } }),
    ).toBe("kris, Public, Why");
  });
});

describe("v1ProfileSummarySchema · covers spec 0045 AC-2, AC-10", () => {
  it("takes zeros and refuses a missing, negative or broken count", () => {
    expect(v1ProfileSummarySchema.safeParse(COUNTS).success).toBe(true);
    for (const bad of [null, -1, 1.5, undefined]) {
      expect(
        v1ProfileSummarySchema.safeParse({ ...COUNTS, showsTracked: bad })
          .success,
      ).toBe(false);
    }
  });
});
