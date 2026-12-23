import { isCatalogListSlug } from "@bestats/core/catalog/lists";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import type { ReactElement, ReactNode } from "react";
import { Platform, View } from "react-native";

import { AmbientBackground } from "@/ui/ambient-background";
import { FONT_FAMILY } from "@/ui/text";

import { tokenColor } from "./token-vars";

/**
 * The page's base colour: the ambient background's near-black
 * (prompts/ambient-background.md, decision 6). The background itself is a
 * view (`AmbientBackground`), drawn by the stacks (`screenLayout`,
 * `tabScreenLayout`) and by the title pages, never before a screen's scroll
 * view (apps/mobile/AGENTS.md, Styling).
 */
export const PAGE_BACKGROUND = tokenColor("color-ambient-base");

/**
 * The solid header's colour: the page's base, so bar and page meet without
 * a seam. Its own name so the title header's fade, the pinned switch's
 * fade, the section bar and the link preview paint exactly this colour.
 */
export const HEADER_BACKGROUND = PAGE_BACKGROUND;

/**
 * Every stack's header and screen look (apps/mobile/AGENTS.md, Styling):
 * each screen is transparent so the ambient background drawn behind it
 * shows, and the native header takes the page's base colour, with no rule
 * under it, so bar and page meet without a seam. The headers stay the
 * platform's own; the screens that give themselves large titles or a
 * backdrop under the bar change them per screen.
 */
export const STACK_SCREEN_OPTIONS = {
  headerStyle: { backgroundColor: HEADER_BACKGROUND },
  headerTintColor: tokenColor("color-foreground"),
  headerShadowVisible: false,
  contentStyle: { backgroundColor: "transparent" },
} as const;

/**
 * A clear header over a title's backdrop (prompts/mobile-look-title-pages.md at v0.0.105,
 * decision 4; prompts/mobile-title-header-clear-bar.md at v0.0.105). Kept beside
 * `STACK_SCREEN_OPTIONS` because it undoes that bar colour: a native header
 * still paints its `headerStyle` colour when transparent, which would cover
 * the artwork's top with an opaque band. The screen's own `headerBackground`
 * then draws the solid colour as the artwork scrolls under it.
 */
export const BACKDROP_HEADER_OPTIONS = {
  headerTransparent: true,
  headerStyle: { backgroundColor: "transparent" },
} as const;

/**
 * A tab root's large title header (apps/mobile/AGENTS.md, Styling;
 * prompts/mobile-look-search.md at v0.0.105, decisions 1 and 7; prompts/mobile-look-library.md at v0.0.105,
 * decision 7): an iOS large title in Inter over the same seamless bar
 * colour, collapsing into the bar as the screen's list scrolls. Android has
 * no large title and shows the plain opaque bar, with the screen below it:
 * nothing there insets a list under a clear bar, so its first line would be
 * hidden. On iOS the screen must draw every state inside its scroll view,
 * which the translucent bar lies over.
 */
export function largeTitleScreenOptions(title: string) {
  return {
    title,
    // A large title needs a translucent bar: on iOS 26 and later
    // react-native-screens insets a screen under an opaque bar itself, and
    // UIKit then loses track of the list's scroll position. Expanded, the
    // bar is clear over the page; collapsed, it takes the bar
    // colour.
    headerTransparent: Platform.OS === "ios",
    headerLargeStyle: { backgroundColor: "transparent" },
    headerLargeTitle: true,
    headerLargeTitleShadowVisible: false,
    headerLargeTitleStyle: {
      fontFamily: FONT_FAMILY,
      fontWeight: "700",
      color: tokenColor("color-foreground"),
    },
    headerTitleStyle: { fontFamily: FONT_FAMILY, fontWeight: "600" },
  } as const;
}

/**
 * Home's and Library's header: none, since the pinned media
 * switch takes the top of the screen (prompts/mobile-media-switch-glass.md at v0.0.105,
 * decision 5). The title still names the screen for the back label of a
 * pushed title.
 */
export function pinnedSwitchScreenOptions(title: string) {
  return { title, headerShown: false } as const;
}

/**
 * Search's header (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2,
 * decision 10): the platform's own bar, titled Search, holding the native
 * search bar (which on iOS 26 and later joins the Search tab) and the
 * Filters toolbar button. It is clear over the page, as the
 * pinned switch's fade under it paints the bar colour; the switch sits
 * below it (`usePinnedBar` with the header's height).
 */
export const SEARCH_SCREEN_OPTIONS = {
  title: "Search",
  headerShown: true,
  ...BACKDROP_HEADER_OPTIONS,
  headerTitleStyle: { fontFamily: FONT_FAMILY, fontWeight: "600" },
} as const;

/** Library's screen options. */
export const LIBRARY_SCREEN_OPTIONS = pinnedSwitchScreenOptions("Library");

/** Home's screen options. */
export const HOME_SCREEN_OPTIONS = pinnedSwitchScreenOptions("BeStats");

/** Account's header (prompts/mobile-look-account.md at v0.0.105, decision 7). */
export const ACCOUNT_SCREEN_OPTIONS = largeTitleScreenOptions("Account");

/**
 * Draws the ambient background under a screen, so a pushed screen is
 * opaque while it slides in (prompts/ambient-background.md, decision 7).
 */
export function screenLayout({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <AmbientBackground />
      {children}
    </View>
  );
}

/**
 * The root stack's screen layout: `screenLayout` for every screen except
 * those named in `sheets`. A form sheet keeps the system's own sheet
 * background, like every other sheet in the app (apps/mobile/AGENTS.md,
 * Styling), and on iOS the ambient layer drew over the sheet's content
 * (spec 0043, AC-4).
 */
export function rootScreenLayout(sheets: readonly string[]) {
  return function layout({
    route,
    children,
  }: {
    route: { name: string };
    children: ReactElement;
  }) {
    return sheets.includes(route.name) ? children : screenLayout({ children });
  };
}

/**
 * A root sheet's content colour: clear on iOS, where the system draws the
 * sheet's own background, and the page's base on Android, where a form
 * sheet draws none and the screen under it would show through.
 */
export const SHEET_CONTENT_STYLE = {
  backgroundColor: Platform.OS === "ios" ? "transparent" : PAGE_BACKGROUND,
};

/** The routes that open a title, or a catalog list when named by its slug. */
const TITLE_ROUTES: Partial<Record<string, LibraryType>> = {
  "movies/[id]": "movie",
  "shows/[id]": "tv",
  "games/[id]": "game",
};

/**
 * True when a route is showing a title: its segment is not one of core's
 * list slugs, the same split the route file makes.
 */
function isTitlePage(route: { name: string; params?: object }): boolean {
  const type = TITLE_ROUTES[route.name];
  if (!type) return false;
  const id = (route.params as { id?: unknown } | undefined)?.id;
  return !(typeof id === "string" && isCatalogListSlug(type, id));
}

/**
 * The tab stacks' screen layout: `screenLayout` for every screen except
 * those named in `bare` and the title pages (apps/mobile/AGENTS.md,
 * Styling). A large title collapses only when its scroll view is first in
 * the screen's view chain, so a screen named in `bare` shows the background
 * its tab stack draws once behind every screen instead. A title page has its
 * scroll view first too, so that iOS finds it to hide the top edge effect,
 * and draws its own background with its artwork (`TitleScroll`,
 * `TitleRead`). The catalog lists share the title routes and keep the layer.
 */
export function tabScreenLayout(bare: readonly string[]) {
  return function layout({
    route,
    children,
  }: {
    route: { name: string; params?: object };
    children: ReactElement;
  }) {
    return bare.includes(route.name) || isTitlePage(route)
      ? children
      : screenLayout({ children });
  };
}
