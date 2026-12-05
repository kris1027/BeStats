import {
  catalogFace,
  EMPTY_FACE,
  faceWords,
  gameFace,
  movieFace,
  showFace,
} from "./card-face";

/**
 * The face each type draws on each library page (prompts/mobile-card-parity.md,
 * decisions 2 and 3; AGENTS.md section 9): the badge's tone says whose value
 * it is, and the pill sits only on the pages that carry one.
 */
const facts = { communityRating: 7.4, releaseDate: "2027-02-01" };

const tones = (face: ReturnType<typeof movieFace>) => ({
  badge: face.badge ? `${face.badge.tone} ${face.badge.text}` : null,
  pill: face.pill?.text ?? null,
});

describe("movieFace", () => {
  it.each([
    ["watchlist", 9, { badge: "community 7.4", pill: null }],
    ["upcoming", null, { badge: null, pill: "01.02.2027" }],
    ["watched", 9, { badge: "personal 9", pill: null }],
    ["watched", null, { badge: "community 7.4", pill: null }],
  ] as const)("on %s with score %s", (page, score, expected) => {
    expect(tones(movieFace(page, facts, score))).toEqual(expected);
  });

  it("draws no badge for a movie with no rating at all", () => {
    expect(
      movieFace("watched", { communityRating: null, releaseDate: null }, null)
        .badge,
    ).toBeNull();
  });
});

describe("gameFace", () => {
  it.each([
    ["coming-soon", null, { badge: "community 7.4", pill: "01.02.2027" }],
    ["watchlist", 8, { badge: "community 7.4", pill: null }],
    ["upcoming", 8, { badge: "personal 8", pill: null }],
    ["watched", null, { badge: "community 7.4", pill: null }],
  ] as const)("on %s with score %s", (page, score, expected) => {
    expect(tones(gameFace(page, facts, score))).toEqual(expected);
  });
});

describe("showFace", () => {
  it("shows the next episode and the show rating on Up next", () => {
    const face = showFace(
      { page: "watchlist", next: { season: 2, episode: 4 } },
      7.25,
      8.1,
    );
    expect(face.pill).toMatchObject({ text: "S02E04", nextEpisode: true });
    expect(face.badge).toMatchObject({ tone: "personal", text: "7.3" });
  });

  it("falls back to TMDB's rating on Upcoming while no season is rated", () => {
    const face = showFace(
      {
        page: "upcoming",
        airDate: "2027-01-05",
        next: { season: 3, episode: 1 },
      },
      null,
      8.1,
    );
    expect(tones(face)).toEqual({ badge: "community 8.1", pill: "05.01.2027" });
  });

  it("draws no pill on Watched", () => {
    expect(
      showFace({ page: "watched", label: "finished" }, 6, null).pill,
    ).toBeNull();
  });
});

describe("catalogFace and faceWords", () => {
  it("draws the community badge alone for a title on no page", () => {
    expect(tones(catalogFace("tv", 8.1))).toEqual({
      badge: "community 8.1",
      pill: null,
    });
  });

  it("says nothing for an empty face", () => {
    expect(faceWords(EMPTY_FACE)).toEqual([]);
  });

  it("names whose value the badge is, after the pill", () => {
    const words = faceWords(movieFace("watched", facts, 9));
    expect(words).toEqual(["Your score 9"]);
  });
});
