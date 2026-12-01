/** The two store listings, set together or not at all. */
export type StoreLinks = { appStore: string; googlePlay: string };

/**
 * The App Store and Google Play listing URLs the home page links to, or null
 * until the store release (spec 0038, AC-3; AGENTS.md section 14, never
 * invent unavailable data; scope Deferred, "Mobile store release").
 *
 * One nullable object rather than two nullable strings, so the page can never
 * show one live store beside one "coming soon". It is the only switch for the
 * store pills: no env var, no flag. Filling it in is the whole change.
 */
export const STORE_LINKS: StoreLinks | null = null;
