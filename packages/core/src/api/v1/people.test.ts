import { describe, expect, it } from "vitest";

import {
  v1FollowOkSchema,
  v1PeoplePageSchema,
  v1PeopleQuerySchema,
  v1PersonProfileSchema,
  v1ProfileIdParamsSchema,
  v1ProfileLibraryEntrySchema,
  v1ProfileLibraryQuerySchema,
  v1ProfileLibrarySchema,
  v1ProfileUsernameParamsSchema,
} from "./people";

const ID = "11111111-1111-4111-8111-111111111111";
const full = {
  access: "full",
  userId: ID,
  username: "anna",
  visibility: "public",
  followerCount: 1,
  followingCount: 0,
  myFollow: "none",
  theirFollow: "following",
  moviesWatched: 2,
  episodesWatched: 3,
  showsTracked: 0,
  gamesFinished: 4,
};

describe("the profile routes' paths and query · covers spec 0044 AC-2, AC-17", () => {
  it("keeps a possible username as typed, trimmed", () => {
    const parse = (profile: string) =>
      v1ProfileUsernameParamsSchema.parse({ profile }).profile;
    expect(parse("Anna_1")).toBe("Anna_1");
    expect(parse(" anna ")).toBe("anna");
  });

  it.each(["", "a", "two words", "admin", "zażółć", "x".repeat(31), "ann%"])(
    "reads %j as nobody rather than bad input",
    (profile) => {
      expect(v1ProfileUsernameParamsSchema.parse({ profile })).toEqual({
        profile: null,
      });
    },
  );

  it("takes only a user ID for the library", () => {
    const ok = (profile: string) =>
      v1ProfileIdParamsSchema.safeParse({ profile }).success;
    expect(ok(ID)).toBe(true);
    expect(ok("anna")).toBe(false);
    expect(ok(`${ID}x`)).toBe(false);
  });

  it("refuses a type, path or page the library does not have", () => {
    const ok = (query: object) =>
      v1ProfileLibraryQuerySchema.safeParse({
        type: "tv",
        path: "/up-next",
        page: "1",
        ...query,
      }).success;
    expect(ok({})).toBe(true);
    expect(ok({ type: "people" })).toBe(false);
    expect(ok({ path: "/search" })).toBe(false);
    expect(ok({ page: "0" })).toBe(false);
    expect(ok({ page: "x" })).toBe(false);
  });
});

describe("a profile's views · covers spec 0044 AC-5, AC-8 to AC-10", () => {
  it("drops what a closed view may not carry, even when it is sent", () => {
    const limited = v1PersonProfileSchema.parse({ ...full, access: "limited" });
    expect(limited).not.toHaveProperty("moviesWatched");
    expect(limited).toHaveProperty("followerCount", 1);
    expect(
      v1PersonProfileSchema.parse({ ...full, access: "blocked_by_you" }),
    ).toEqual({ access: "blocked_by_you", userId: ID, username: "anna" });
  });

  it("drops a time from the owner's account", () => {
    expect(
      v1PersonProfileSchema.parse({
        ...full,
        createdAt: "2026-12-01T10:00:00Z",
      }),
    ).toEqual(full);
  });

  it("fails on a missing count, never guessing zero", () => {
    for (const access of ["self", "full"]) {
      expect(
        v1PersonProfileSchema.safeParse({
          ...full,
          access,
          episodesWatched: null,
        }).success,
      ).toBe(false);
    }
  });

  it("has no view for an access it does not know", () => {
    expect(
      v1PersonProfileSchema.safeParse({ ...full, access: "none" }).success,
    ).toBe(false);
  });
});

describe("a profile's library · covers spec 0044 AC-7, AC-8, AC-12", () => {
  const movie = {
    type: "movie",
    id: 603,
    path: "/movies/603",
    rating: 9,
    card: {
      kind: "title",
      name: "The Matrix",
      posterUrl: null,
      releaseDate: "1999-03-31",
    },
  };
  const page = {
    type: "movie",
    path: "/watched",
    page: 1,
    pageSize: 24,
    entries: [movie],
    total: 1,
    failedCount: 0,
    capped: false,
    nextPage: null,
  };

  it("drops a watch time, the viewer's state and the community rating", () => {
    expect(
      v1ProfileLibraryEntrySchema.parse({
        ...movie,
        watchedAt: "2026-12-01T10:00:00Z",
        user: { rating: 3 },
        card: { ...movie.card, tmdbRating: 8.2 },
      }),
    ).toEqual(movie);
  });

  it("takes a failed read, a lost title and a full precision show rating", () => {
    const show = { type: "tv", id: 1, path: "/shows/1", rating: 7.25 };
    for (const entry of [
      { ...movie, card: null },
      { ...movie, rating: null, card: { kind: "missing" } },
      { ...show, card: null },
    ]) {
      expect(v1ProfileLibraryEntrySchema.parse(entry)).toEqual(entry);
    }
  });

  it.each([0, 0.5, 10.5])("refuses %d as a score", (rating) => {
    expect(
      v1ProfileLibraryEntrySchema.safeParse({ ...movie, rating }).success,
    ).toBe(false);
  });

  it("accepts a page, and refuses one that points back at itself", () => {
    expect(v1ProfileLibrarySchema.parse(page)).toEqual(page);
    expect(
      v1ProfileLibrarySchema.safeParse({ ...page, nextPage: 1 }).success,
    ).toBe(false);
  });
});

describe("the follow contracts · covers spec 0046 AC-2, AC-9, AC-12, AC-18", () => {
  const anna = {
    userId: "6f9619ff-8b86-4d01-b42d-00c04fc964ff",
    username: "anna",
  };
  const page = {
    page: 1,
    pageSize: 50,
    people: [anna],
    total: 1,
    nextPage: null,
  };

  it.each(["0", "-1", "1.5", "", "abc", "1e3"])("refuses page %j", (value) => {
    expect(v1PeopleQuerySchema.safeParse({ page: value }).success).toBe(false);
  });

  it("reads no page as the first, and goes past the catalog's 500", () => {
    expect(v1PeopleQuerySchema.parse({})).toEqual({ page: 1 });
    expect(v1PeopleQuerySchema.parse({ page: "501" })).toEqual({ page: 501 });
  });

  it("drops a position or a status a row might carry", () => {
    expect(
      v1PeoplePageSchema.parse({
        ...page,
        people: [{ ...anna, listPosition: 1, status: "declined" }],
      }),
    ).toEqual(page);
  });

  it("takes only the two states a follow can end in", () => {
    for (const follow of ["following", "requested"]) {
      expect(v1FollowOkSchema.safeParse({ ok: true, follow }).success).toBe(
        true,
      );
    }
    for (const follow of ["none", "declined"]) {
      expect(v1FollowOkSchema.safeParse({ ok: true, follow }).success).toBe(
        false,
      );
    }
  });
});
