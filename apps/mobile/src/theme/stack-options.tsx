import { isCatalogListSlug } from "@bestats/core/catalog/lists";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import type { ReactNode } from "react";
import { View } from "react-native";

import { PageBackground } from "@/components/page-background";
import { FONT_FAMILY } from "@/components/text";

import { fractionToken, tokenColor, tokenColorOver } from "./token-vars";

/**
 * The solid header's colour: the colour the page background settles to at
 * its top edge, so bar and page meet without a seam. Its own constant so
 * the title header's fade paints exactly this colour (AGENTS.md section 3).
 */
export const HEADER_BACKGROUND = tokenColorOver(
  "color-page-top",
  "color-page-wash",
  fractionToken("page-wash-alpha"),
);

/**
 * Every stack's header and screen look (apps/mobile/AGENTS.md, Styling):
 * the screen itself is transparent so the
 * page background shows, and the native header takes the colour the
 * background settles to at its top edge (its top colour under the wash),
 * with no rule under it, so bar and page meet without a seam. The
 * headers stay the platform's own (decision 1); the slices that give screens
 * large titles or a backdrop under the bar change them per screen.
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
 * no large title and shows the plain bar. The screen must be bare in
 * `tabScreenLayout` and draw every state inside its scroll view, which the
 * translucent bar lies over.
 */
export function largeTitleScreenOptions(title: string) {
  return {
    title,
    // A large title needs a translucent bar: on iOS 26 and later
    // react-native-screens insets a screen under an opaque bar itself, and
    // UIKit then loses track of the list's scroll position. Expanded, the
    // bar is clear over the page background; collapsed, it takes the bar
    // colour.
    headerTransparent: true,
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
 * Filters toolbar button. It is clear over the page background, as the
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
 * Draws the still page background under each screen of a stack, so no
 * screen paints its own (apps/mobile/AGENTS.md, Styling).
 */
export function screenLayout({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <PageBackground />
      {children}
    </View>
  );
}

/** The routes that open a title, or a catalog list when named by its slug. */
const TITLE_ROUTES: Partial<Record<string, LibraryType>> = {
  "movies/[id]": "movie",
  "shows/[id]": "tv",
  "games/[id]": "game",
};

/**
 * True when a route is showing a title: its segment is not one of core's list
 * slugs, the same split the route file makes.
 */
function isTitlePage(route: { name: string; params?: object }): boolean {
  const type = TITLE_ROUTES[route.name];
  if (!type) return false;
  const id = (route.params as { id?: unknown } | undefined)?.id;
  return !(typeof id === "string" && isCatalogListSlug(type, id));
}

/**
 * The tab stacks' screen layout: `screenLayout` for every screen except
 * those named in `bare` and the title pages (apps/mobile/AGENTS.md, Styling).
 *
 * A screen named in `bare` shows the still background its tab stack draws
 * behind every screen. A large title collapses only when its scroll view is
 * first in the screen's view chain, and the background layer sits before it
 * (prompts/mobile-look-search.md at v0.0.105, decision 7). The background never moves,
 * so the two look alike. A title page has its scroll view first too, so that
 * iOS finds it to hide the top edge effect, but it draws its own background,
 * in `TitleScroll` and `TitleRead` (prompts/mobile-backdrop-clear-top.md at v0.0.105).
 * The catalog lists share the title routes and keep the layer.
 */
export function tabScreenLayout(bare: readonly string[]) {
  return function layout({
    route,
    children,
  }: {
    route: { name: string; params?: object };
    children: ReactNode;
  }) {
    return bare.includes(route.name) || isTitlePage(route) ? (
      <>{children}</>
    ) : (
      screenLayout({ children })
    );
  };
}
