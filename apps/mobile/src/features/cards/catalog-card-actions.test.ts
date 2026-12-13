import { CARD_STATE_CHUNK, cardStateChunks } from "./card-states";
import {
  type CardPlace,
  gameCardFace,
  gameCardMenu,
  movieCardFace,
  movieCardMenu,
  showCardFace,
  showCardMenu,
} from "./catalog-card-actions";

const TODAY = "2026-11-24";

/** The face of a placed card, or null for a card on no page. */
const faceOf = (place: CardPlace | null) => place?.face ?? null;
const RELEASED = "2026-01-10";
const UNRELEASED = "2027-03-01";
const EMPTY_MOVIE = { planned: false, watchedAt: null, rating: null };
const WATCHED = "2026-11-01T10:00:00.000Z";

/** covers: prompts/mobile-look-card-actions.md at v0.0.105, decisions 2, 8 and 9 */
describe("movie card menu", () => {
  it("offers Plan and Mark watched on a released movie with no state", () => {
    expect(movieCardMenu(EMPTY_MOVIE, RELEASED, TODAY)).toEqual([
      {
        id: "plan",
        title: "Plan",
        destructive: false,
        disabled: false,
        write: { kind: "watchlist", value: true, clears: "planned" },
      },
      {
        id: "watched",
        title: "Mark watched",
        destructive: false,
        disabled: false,
        write: { kind: "watched", value: true },
      },
    ]);
  });

  it("turns each action into its removal once it holds", () => {
    const planned = movieCardMenu(
      { ...EMPTY_MOVIE, planned: true },
      RELEASED,
      TODAY,
    );
    expect(planned[0]).toMatchObject({
      title: "Remove from plan",
      destructive: true,
      write: { kind: "watchlist", value: false },
    });
    const watched = movieCardMenu(
      { ...EMPTY_MOVIE, watchedAt: WATCHED, rating: 8 },
      RELEASED,
      TODAY,
    );
    expect(watched[1]).toMatchObject({
      title: "Remove watched mark",
      destructive: true,
      write: { kind: "watched", value: false, clears: "unwatched" },
    });
  });

  it("keeps Mark watched off before the release day, but a mark can go", () => {
    expect(movieCardMenu(EMPTY_MOVIE, UNRELEASED, TODAY)[1]?.disabled).toBe(
      true,
    );
    expect(movieCardMenu(EMPTY_MOVIE, null, TODAY)[1]?.disabled).toBe(true);
    expect(
      movieCardMenu(
        { ...EMPTY_MOVIE, watchedAt: WATCHED },
        UNRELEASED,
        TODAY,
      )[1]?.disabled,
    ).toBe(false);
    expect(movieCardMenu(EMPTY_MOVIE, TODAY, TODAY)[1]?.disabled).toBe(false);
  });

  const movie = (releaseDate: string | null) => ({
    communityRating: 7.4,
    releaseDate,
  });

  /** covers: prompts/mobile-card-parity.md, decisions 4 and 5 */
  it("draws a movie's library page face: TMDB on Watchlist, the score on Watched", () => {
    expect(
      faceOf(
        movieCardFace(
          { ...EMPTY_MOVIE, planned: true },
          movie(RELEASED),
          TODAY,
        ),
      ),
    ).toEqual({
      badge: {
        tone: "community",
        value: 7.4,
        text: "7.4",
        label: "TMDB rating 7.4",
      },
      pill: null,
    });
    expect(
      faceOf(
        movieCardFace(
          { planned: false, watchedAt: WATCHED, rating: 8 },
          movie(RELEASED),
          TODAY,
        ),
      ),
    ).toEqual({
      badge: { tone: "personal", value: 8, text: "8", label: "Your score 8" },
      pill: null,
    });
    // Watched with no score: TMDB's rating, as on the Watched page.
    expect(
      faceOf(
        movieCardFace(
          { ...EMPTY_MOVIE, watchedAt: WATCHED },
          movie(RELEASED),
          TODAY,
        ),
      ),
    ).toEqual({
      badge: {
        tone: "community",
        value: 7.4,
        text: "7.4",
        label: "TMDB rating 7.4",
      },
      pill: null,
    });
    // No state: on no page, so the card stays the catalog card.
    expect(
      faceOf(movieCardFace(EMPTY_MOVIE, movie(RELEASED), TODAY)),
    ).toBeNull();
  });

  it("draws a Coming soon movie with the release pill and no badge", () => {
    const upcoming = faceOf(
      movieCardFace(
        { ...EMPTY_MOVIE, planned: true },
        movie(UNRELEASED),
        TODAY,
      ),
    );
    expect(upcoming?.badge).toBeNull();
    expect(upcoming?.pill?.text).toBe("01.03.2027");
    expect(
      faceOf(
        movieCardFace({ ...EMPTY_MOVIE, planned: true }, movie(null), TODAY),
      )?.pill?.text,
    ).toBe("Date TBA");
  });
});

describe("show card menu", () => {
  const show = {
    tracked: false,
    progress: null,
    seasonRatings: [],
    showRating: 7.5,
    place: null,
    seasonProgress: [],
  };

  it("offers Track, then Stop tracking", () => {
    expect(showCardMenu(show)).toEqual([
      {
        id: "tracking",
        title: "Track",
        destructive: false,
        disabled: false,
        write: true,
      },
    ]);
    expect(showCardMenu({ ...show, tracked: true })[0]).toMatchObject({
      title: "Stop tracking",
      destructive: true,
      write: false,
    });
  });

  it("draws the face of the page the server placed the show on", () => {
    expect(
      faceOf(
        showCardFace(
          {
            ...show,
            tracked: true,
            place: { page: "watched", label: "finished" },
          },
          8.4,
        ),
      ),
    ).toEqual({
      badge: {
        tone: "personal",
        value: 7.5,
        text: "7.5",
        label: "Your show rating 7.5",
      },
      pill: null,
    });
    const upNext = faceOf(
      showCardFace(
        {
          ...show,
          tracked: true,
          place: { page: "watchlist", next: { season: 2, episode: 3 } },
        },
        8.4,
      ),
    );
    // Up next carries both: the next episode and the user's show rating.
    expect(upNext?.badge).toMatchObject({ tone: "personal", text: "7.5" });
    expect(upNext?.pill).toMatchObject({ nextEpisode: true, isDate: false });
    const upcoming = faceOf(
      showCardFace(
        {
          ...show,
          tracked: true,
          place: { page: "upcoming", airDate: null, next: null },
        },
        8.4,
      ),
    );
    expect(upcoming).toMatchObject({
      badge: { text: "7.5" },
      pill: { text: "Date TBA" },
    });
    // No rated season: TMDB's rating in amber, never a zero (AGENTS.md
    // section 9).
    expect(
      faceOf(
        showCardFace(
          {
            ...show,
            showRating: null,
            tracked: true,
            place: { page: "watchlist", next: { season: 1, episode: 1 } },
          },
          8.4,
        ),
      )?.badge,
    ).toEqual({
      tone: "community",
      value: 8.4,
      text: "8.4",
      label: "TMDB rating 8.4",
    });
    // Not placed (untracked, or its catalog read failed): the catalog card.
    expect(faceOf(showCardFace(show, 8.4))).toBeNull();
  });
});

describe("game card menu", () => {
  it("offers Want to play, even before release", () => {
    for (const date of [RELEASED, UNRELEASED, null]) {
      expect(gameCardMenu({ status: null, rating: null }, date, TODAY)).toEqual(
        [
          {
            id: "status",
            title: "Want to play",
            destructive: false,
            disabled: false,
            write: { kind: "status", value: "want_to_play" },
          },
        ],
      );
    }
  });

  it("offers removal for any status", () => {
    for (const status of ["want_to_play", "playing", "finished"] as const) {
      expect(gameCardMenu({ status, rating: null }, RELEASED, TODAY)).toEqual([
        {
          id: "status",
          title: "Remove from your games",
          destructive: true,
          disabled: false,
          write: { kind: "status", value: null },
        },
      ]);
    }
  });

  const game = (releaseDate: string | null) => ({
    communityRating: 81,
    releaseDate,
  });

  it("draws a game's library page face", () => {
    const igdb = {
      tone: "community",
      value: 81,
      text: "81.0",
      label: "IGDB community rating 81.0",
    };
    expect(
      faceOf(
        gameCardFace(
          { status: "want_to_play", rating: null },
          game(RELEASED),
          TODAY,
        ),
      ),
    ).toEqual({ badge: igdb, pill: null });
    const comingSoon = faceOf(
      gameCardFace(
        { status: "want_to_play", rating: null },
        game(UNRELEASED),
        TODAY,
      ),
    );
    expect(comingSoon?.badge).toEqual(igdb);
    expect(comingSoon?.pill?.text).toBe("01.03.2027");
    expect(
      faceOf(
        gameCardFace({ status: "finished", rating: 9 }, game(RELEASED), TODAY),
      ),
    ).toEqual({
      badge: { tone: "personal", value: 9, text: "9", label: "Your score 9" },
      pill: null,
    });
    expect(
      faceOf(
        gameCardFace(
          { status: "playing", rating: null },
          game(RELEASED),
          TODAY,
        ),
      )?.badge,
    ).toEqual(igdb);
    expect(
      faceOf(
        gameCardFace({ status: null, rating: null }, game(UNRELEASED), TODAY),
      ),
    ).toBeNull();
  });
});

describe("card state chunks (R6)", () => {
  it("slices ids by page so a new page never moves an earlier slice", () => {
    const first = Array.from({ length: CARD_STATE_CHUNK }, (_, i) => i + 1);
    const both = [...first, ...first.map((id) => id + 100)];
    expect(cardStateChunks(first)).toEqual([first]);
    expect(cardStateChunks(both)[0]).toEqual(first);
    expect(cardStateChunks(both)).toHaveLength(2);
    expect(cardStateChunks([3, 3, 4])).toEqual([[3, 4]]);
  });

  it("keeps a later slice's ids when a title repeats across pages", () => {
    const first = Array.from({ length: CARD_STATE_CHUNK }, (_, i) => i + 1);
    const second = [1, ...first.slice(1).map((id) => id + 100)];
    const chunks = cardStateChunks([...first, ...second]);
    expect(chunks[0]).toEqual(first);
    expect(chunks[1]).toEqual(second);
    expect(cardStateChunks([])).toEqual([]);
  });
});
