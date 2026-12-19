/**
 * The words the iOS and Android native views both draw, kept once so the
 * two platforms never drift apart (prompts/mobile-native-controls-review-fixes.md at v0.0.105,
 * decision 9). Screen state and the rules stay in each view's model; copy
 * shared with the web comes from `@bestats/core` instead.
 */
export const NATIVE_COPY = {
  yourScore: "Your score",
  done: "Done",
  filters: "Filters",
  platforms: "Platforms",
  genres: "Genres",
  year: "Year",
  rating: "Rating",
  backToFilters: "Back to filters",
  clearFilters: "Clear filters",
  signOut: "Sign out",
  username: "Username",
  showPassword: "Show password",
  cancel: "Cancel",
  rate: "Rate",
  deleteAccountQuestion: "Delete your account?",
  /** Joined to a link's spoken name, for a page that leaves the app. */
  opensInBrowser: "opens in the browser",
} as const;
