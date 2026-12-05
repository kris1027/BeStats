/**
 * Every mark a card can carry, in the order the key lists them on the app's
 * About (prompts/mobile-look-account.md at v0.0.105, decision 9; the web footer's key went
 * with spec 0038). The app draws its own icon per `mark`; the words live here
 * so they stay beside the rules that place each mark (AGENTS.md section 3). Each two state mark is listed as
 * a pair, action then done: Plan and Planned, Mark watched and Watched.
 */
export const ICON_KEY_ENTRIES = [
  { mark: "communityRating", label: "TMDB / IGDB rating" },
  { mark: "personalScore", label: "Your score" },
  { mark: "plan", label: "Plan / Track / Want to play" },
  { mark: "planned", label: "Planned / Want to play" },
  { mark: "markWatched", label: "Mark watched" },
  { mark: "watched", label: "Watched" },
  { mark: "nextEpisode", label: "Next episode" },
  { mark: "releaseDate", label: "Release date" },
  { mark: "remove", label: "Remove" },
] as const;

export type IconKeyMark = (typeof ICON_KEY_ENTRIES)[number]["mark"];

/** The accessible name of the key's list, on both apps. */
export const ICON_KEY_LABEL = "Icon key";
