import { CHANGE_PASSWORD_COPY } from "@bestats/core/auth/messages";
import { BLOCK_COPY, FOLLOW_COPY } from "@bestats/core/people/follow";
import { PROFILE_PAGE_COPY } from "@bestats/core/people/profile-page";
import { Stack, ThemeProvider, useTheme } from "expo-router";
import { View } from "react-native";

import { AmbientBackground } from "@/ui/ambient-background";
import {
  ACCOUNT_SCREEN_OPTIONS,
  HOME_SCREEN_OPTIONS,
  LIBRARY_SCREEN_OPTIONS,
  SEARCH_SCREEN_OPTIONS,
  STACK_SCREEN_OPTIONS,
  tabScreenLayout,
} from "@/ui/theme/stack-options";

/**
 * Search, Library and Account show the background the tab stack draws once
 * behind its screens: Account for its large title, which collapses only
 * with its scroll view first in the screen, and Search and Library with it,
 * since the shared layer looks the same. `tabScreenLayout` also leaves the
 * layer off movie, show and game pages, which draw their own with their
 * artwork (prompts/ambient-background.md, decision 7).
 */
const TAB_SCREEN_LAYOUT = tabScreenLayout(["search", "library", "account"]);

/**
 * Each tab's first screen. The four tabs share this folder, so a movie,
 * show, game or list screen opened in a tab is pushed on that tab's own
 * stack; the anchor names the screen each group's stack starts on, keyed by
 * the group's name without its parentheses (Expo Router's `groupName`).
 */
export const unstable_settings = {
  index: { anchor: "index" },
  search: { anchor: "search" },
  library: { anchor: "library" },
  account: { anchor: "account" },
};

/**
 * The stack inside every tab (prompts/mobile-app-shell-catalog.md at v0.0.105, decision
 * 3). Each tab root sets its own title; title screens set theirs once their
 * data loads. The stack draws the ambient background once behind its
 * screens for the bare tab roots (`TAB_SCREEN_LAYOUT`); every other screen
 * draws its own, so a pushed screen is never see through.
 */
export default function TabStack() {
  const theme = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <AmbientBackground />
      {/* The native stack paints its container in the theme's background,
          which would hide the background behind a bare screen. */}
      <ThemeProvider
        value={{
          ...theme,
          colors: { ...theme.colors, background: "transparent" },
        }}
      >
        <Stack
          screenOptions={{
            ...STACK_SCREEN_OPTIONS,
            headerBackButtonDisplayMode: "minimal",
          }}
          screenLayout={TAB_SCREEN_LAYOUT}
        >
          <Stack.Screen name="index" options={HOME_SCREEN_OPTIONS} />
          <Stack.Screen name="search" options={SEARCH_SCREEN_OPTIONS} />
          <Stack.Screen name="library" options={LIBRARY_SCREEN_OPTIONS} />
          <Stack.Screen name="account" options={ACCOUNT_SCREEN_OPTIONS} />
          <Stack.Screen
            name="account/delete"
            options={{ title: "Delete account" }}
          />
          <Stack.Screen
            name="account/password"
            options={{ title: CHANGE_PASSWORD_COPY.heading }}
          />
          <Stack.Screen name="account/about" options={{ title: "About" }} />
          <Stack.Screen
            name="account/follow-requests"
            options={{ title: FOLLOW_COPY.requests }}
          />
          <Stack.Screen
            name="account/followers"
            options={{ title: FOLLOW_COPY.followers }}
          />
          <Stack.Screen
            name="account/following"
            options={{ title: FOLLOW_COPY.following }}
          />
          <Stack.Screen
            name="account/blocked"
            options={{ title: BLOCK_COPY.blocked }}
          />
          <Stack.Screen name="movies/[id]" options={{ title: "" }} />
          <Stack.Screen name="shows/[id]" options={{ title: "" }} />
          <Stack.Screen
            name="shows/[id]/season/[number]"
            options={{ title: "" }}
          />
          <Stack.Screen name="games/[id]" options={{ title: "" }} />
          <Stack.Screen
            name="games/[id]/screenshots"
            options={{ presentation: "fullScreenModal", title: "" }}
          />
          <Stack.Screen
            name="users/[username]"
            options={{ title: PROFILE_PAGE_COPY.title }}
          />
        </Stack>
      </ThemeProvider>
    </View>
  );
}
