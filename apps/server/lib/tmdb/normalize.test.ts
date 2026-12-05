import { describe, expect, it } from "vitest";

import { SHOW_CAST_LIMIT } from "./constants";
import {
  normalizeCast,
  normalizeCompanies,
  normalizeCreators,
  normalizeCrew,
  normalizeEpisodeToAir,
  normalizeMovieSummary,
  normalizeSeasonDetail,
  normalizeSeasonSummary,
  normalizeShowCast,
  normalizeTvSummary,
  resolveOverview,
  showStatusOf,
} from "./normalize";

/** covers: spec 0015, AC-1 (an unknown status never reads as finished) */
describe("showStatusOf", () => {
  it.each(["Returning Series", "Ended", "Canceled", "Pilot"])(
    "keeps the documented %j",
    (status) => {
      expect(showStatusOf(status)).toBe(status);
    },
  );

  it.each([null, undefined, "", "ended", "Cancelled", "toString"])(
    "maps %j to the empty status",
    (status) => {
      expect(showStatusOf(status)).toBe("");
    },
  );
});

/**
 * covers: spec 0006, AC-4, AC-5
 *
 * The fixture tests in `reads.test.ts` prove the fallback end to end on real
 * payloads. These pin the edges of the choice itself, where a wrong branch
 * would show a guessed language or invent an overview.
 */
describe("resolveOverview", () => {
  const french = { iso_639_1: "fr", data: { overview: "Un texte." } };

  it("prefers English, trimmed, even when the original language has one", () => {
    expect(resolveOverview("  An overview.  ", "fr", [french])).toEqual({
      overview: "An overview.",
      overviewLanguage: "en",
    });
  });

  it("treats a blank English overview as missing and falls back", () => {
    expect(resolveOverview(" \n ", "fr", [french])).toEqual({
      overview: "Un texte.",
      overviewLanguage: "fr",
    });
  });

  it.each([null, undefined])(
    "is absent, not invented, when translations are %s",
    (translations) => {
      expect(resolveOverview(null, "fr", translations)).toEqual({
        overview: null,
        overviewLanguage: null,
      });
    },
  );

  it("skips a matching entry with no data and uses the next one", () => {
    const result = resolveOverview("", "fr", [
      { iso_639_1: "fr", data: null },
      { iso_639_1: "fr", data: { overview: null } },
      { iso_639_1: "fr", data: { overview: "Le bon texte." } },
    ]);

    expect(result).toEqual({
      overview: "Le bon texte.",
      overviewLanguage: "fr",
    });
  });

  it("keeps the first usable match, so the choice is stable across reads", () => {
    const result = resolveOverview(null, "fr", [
      { iso_639_1: "fr", data: { overview: "Premier." } },
      { iso_639_1: "fr", data: { overview: "Second." } },
    ]);

    expect(result.overview).toBe("Premier.");
  });

  it("matches the language code exactly", () => {
    const result = resolveOverview(null, "fr", [
      { iso_639_1: "FR", data: { overview: "Majuscules." } },
    ]);

    expect(result).toEqual({ overview: null, overviewLanguage: null });
  });
});

/**
 * covers: spec 0006, AC-6
 *
 * TMDB lists an actor once per role (Peter Sellers three times in Dr.
 * Strangelove), so the cast row keys on the credit, never the person.
 */
describe("normalizeCast", () => {
  const credit = { id: 7, name: "Peter Sellers", profile_path: null };

  it("keeps a distinct credit id for each role the same person plays", () => {
    const cast = normalizeCast([
      { ...credit, credit_id: "a", character: "Mandrake", order: 0 },
      { ...credit, credit_id: "b", character: "Muffley", order: 1 },
    ]);

    expect(cast.map((member) => member.creditId)).toEqual(["a", "b"]);
    expect(cast.map((member) => member.personId)).toEqual([7, 7]);
  });

  it("still gives each role its own id when TMDB sends none", () => {
    const cast = normalizeCast([
      { ...credit, order: 0 },
      { ...credit, order: 1 },
    ]);

    expect(new Set(cast.map((member) => member.creditId)).size).toBe(2);
  });
});

/**
 * covers: spec 0009, AC-8
 *
 * `reads.test.ts` proves the order and the role choice on the real Breaking
 * Bad payload. These pin the edges a real payload rarely shows: missing
 * counts, missing order, missing character and a huge cast.
 */
describe("normalizeShowCast", () => {
  const person = (
    id: number,
    total: number | null,
    order: number | null,
    roles: {
      credit_id: string;
      character?: string | null;
      episode_count?: number | null;
    }[] = [
      { credit_id: `c${id}`, character: `Role ${id}`, episode_count: total },
    ],
  ) => ({
    id,
    name: `Person ${id}`,
    profile_path: null,
    total_episode_count: total,
    order,
    roles,
  });

  it("returns an empty cast when TMDB sends none", () => {
    expect(normalizeShowCast(null)).toEqual([]);
    expect(normalizeShowCast(undefined)).toEqual([]);
  });

  it("sorts a person with no order after the ordered ones on the same count", () => {
    const cast = normalizeShowCast([
      person(1, 10, null),
      person(2, 10, 5),
      person(3, 10, 0),
    ]);

    expect(cast.map((member) => member.personId)).toEqual([3, 2, 1]);
  });

  it("treats a missing episode count as zero, never as the most", () => {
    const cast = normalizeShowCast([person(1, null, 0), person(2, 1, 9)]);

    expect(cast.map((member) => member.personId)).toEqual([2, 1]);
  });

  it("prefers a counted role over one with no count", () => {
    const [member] = normalizeShowCast([
      person(1, 5, 0, [
        { credit_id: "none", character: "Cameo", episode_count: null },
        { credit_id: "main", character: "Lead", episode_count: 5 },
      ]),
    ]);

    expect(member).toMatchObject({ creditId: "main", character: "Lead" });
  });

  it("leaves a missing character empty rather than inventing one", () => {
    const [member] = normalizeShowCast([
      person(1, 3, 0, [{ credit_id: "x", character: null, episode_count: 3 }]),
    ]);

    expect(member?.character).toBe("");
  });

  it("keeps no private sort field in the result", () => {
    const [member] = normalizeShowCast([person(1, 3, 0)]);

    expect(member).not.toHaveProperty("totalEpisodes");
  });

  it(`cuts a long cast to ${SHOW_CAST_LIMIT}, keeping the most episodes`, () => {
    const many = Array.from({ length: 40 }, (_, i) => person(i + 1, i, i));

    const cast = normalizeShowCast(many);

    expect(cast).toHaveLength(SHOW_CAST_LIMIT);
    expect(cast[0]?.personId).toBe(40);
    expect(cast.at(-1)?.personId).toBe(40 - SHOW_CAST_LIMIT + 1);
  });
});

/**
 * covers: spec 0009, AC-9
 *
 * TMDB sends `"name": ""` for some seasons; a blank name would leave the
 * season heading, tab title and card link with no text.
 */
describe("season name fallback", () => {
  const summary = { season_number: 2, air_date: null, poster_path: null };

  it.each([
    ["missing", undefined],
    ["null", null],
    ["empty", ""],
    ["blank", "   "],
  ])("falls back to Season N when the name is %s", (_label, name) => {
    expect(normalizeSeasonSummary({ ...summary, name }).name).toBe("Season 2");
    expect(
      normalizeSeasonDetail(
        { ...summary, name, overview: null, episodes: [] },
        1396,
      ).name,
    ).toBe("Season 2");
  });

  it("keeps a real season name", () => {
    expect(normalizeSeasonSummary({ ...summary, name: "Book One" }).name).toBe(
      "Book One",
    );
  });
});

/** covers: spec 0020, AC-7 (a malformed last or next episode is null) */
describe("normalizeEpisodeToAir", () => {
  it("keeps the place and the date", () => {
    expect(
      normalizeEpisodeToAir({
        season_number: 2,
        episode_number: 5,
        air_date: "2026-10-01",
        id: 9,
      }),
    ).toEqual({ seasonNumber: 2, episodeNumber: 5, airDate: "2026-10-01" });
  });

  it("keeps a special and an episode with no date", () => {
    expect(
      normalizeEpisodeToAir({
        season_number: 0,
        episode_number: 1,
        air_date: null,
      }),
    ).toEqual({ seasonNumber: 0, episodeNumber: 1, airDate: null });
    expect(
      normalizeEpisodeToAir({ season_number: 1, episode_number: 1 }),
    ).toEqual({
      seasonNumber: 1,
      episodeNumber: 1,
      airDate: null,
    });
  });

  it.each([
    ["no value", null],
    ["a string", "S1E1"],
    ["no episode number", { season_number: 1, air_date: "2026-10-01" }],
    [
      "episode number 0",
      { season_number: 1, episode_number: 0, air_date: "2026-10-01" },
    ],
    [
      "a negative season",
      { season_number: -1, episode_number: 1, air_date: null },
    ],
    [
      "a fractional number",
      { season_number: 1, episode_number: 1.5, air_date: null },
    ],
    [
      "a date that is not a day",
      { season_number: 1, episode_number: 2, air_date: "2026-02-30" },
    ],
  ])("reads %s as null", (_label, raw) => {
    expect(normalizeEpisodeToAir(raw)).toBeNull();
  });
});

/** covers: spec 0022, AC-15 */
describe("normalizeCrew", () => {
  it("reads directors and writers, Screenplay and Writer but not Story", () => {
    expect(
      normalizeCrew([
        { name: "David Fincher", job: "Director" },
        { name: "Jim Uhls", job: "Screenplay" },
        { name: "Chuck Palahniuk", job: "Novel" },
        { name: "Someone", job: "Story" },
      ]),
    ).toEqual({ directors: ["David Fincher"], writers: ["Jim Uhls"] });
  });

  it("deduplicates writers in credit order, then caps them at 3", () => {
    expect(
      normalizeCrew([
        { name: "A", job: "Writer" },
        { name: "A", job: "Screenplay" },
        { name: "B", job: "Screenplay" },
        { name: "C", job: "Writer" },
        { name: "D", job: "Writer" },
      ]).writers,
    ).toEqual(["A", "B", "C"]);
  });

  it("drops a malformed credit and has no names with no crew", () => {
    expect(normalizeCrew([{ job: "Director" }, null])).toEqual({
      directors: [],
      writers: [],
    });
    expect(normalizeCrew(undefined)).toEqual({ directors: [], writers: [] });
  });
});

/** covers: spec 0022, AC-15 */
describe("normalizeCreators", () => {
  it("keeps up to 3 names, deduplicated, dropping a malformed one", () => {
    expect(
      normalizeCreators([
        { name: "A" },
        { name: "A" },
        {},
        { name: "B" },
        { name: "C" },
        { name: "D" },
      ]),
    ).toEqual(["A", "B", "C"]);
  });
});

/** covers: spec 0022, AC-16 */
describe("normalizeCompanies", () => {
  it("keeps a missing logo null and drops a malformed or unnamed entry", () => {
    const companies = normalizeCompanies([
      { id: 1, name: "AMC", logo_path: "/amc.png" },
      { id: 2, name: "No Logo", logo_path: null },
      { id: 3, name: "  " },
      { name: "No id" },
    ]);
    expect(companies.map((company) => company.name)).toEqual([
      "AMC",
      "No Logo",
    ]);
    expect(companies[0]?.logoUrl).toContain("/w154/amc.png");
    expect(companies[1]?.logoUrl).toBeNull();
  });
});

/**
 * covers: prompts/home-parallax-landing.md at v0.0.105, decision 10
 *
 * A list result's backdrop reaches the summary, so the landing's wide cards
 * and hero need no detail read, and a missing one stays null.
 */
describe("summary backdrops", () => {
  const movie = { id: 1, title: "A", poster_path: null, release_date: null };
  const show = { id: 2, name: "B", poster_path: null, first_air_date: null };

  it("carries a movie's backdrop at the backdrop size", () => {
    expect(
      normalizeMovieSummary({ ...movie, backdrop_path: "/m.jpg" }).backdropUrl,
    ).toBe("https://image.tmdb.org/t/p/w1280/m.jpg");
  });

  it("carries a show's backdrop at the backdrop size", () => {
    expect(
      normalizeTvSummary({ ...show, backdrop_path: "/s.jpg" }).backdropUrl,
    ).toBe("https://image.tmdb.org/t/p/w1280/s.jpg");
  });

  it("keeps a missing backdrop null", () => {
    expect(
      normalizeMovieSummary({ ...movie, backdrop_path: null }).backdropUrl,
    ).toBeNull();
    expect(normalizeTvSummary(show).backdropUrl).toBeNull();
  });
});
