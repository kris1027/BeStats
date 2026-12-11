import { CHANGE_PASSWORD_COPY } from "@bestats/core/auth/messages";
import { Stack } from "expo-router";

import {
  ACCOUNT_SCREEN_OPTIONS,
  HOME_SCREEN_OPTIONS,
  LIBRARY_SCREEN_OPTIONS,
  SEARCH_SCREEN_OPTIONS,
  STACK_SCREEN_OPTIONS,
} from "@/ui/theme/stack-options";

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
 * data loads. `STACK_SCREEN_OPTIONS` paints every screen the page's black.
 */
export default function TabStack() {
  return (
    <Stack
      screenOptions={{
        ...STACK_SCREEN_OPTIONS,
        headerBackButtonDisplayMode: "minimal",
      }}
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
      <Stack.Screen name="movies/[id]" options={{ title: "" }} />
      <Stack.Screen name="shows/[id]" options={{ title: "" }} />
      <Stack.Screen name="shows/[id]/season/[number]" options={{ title: "" }} />
      <Stack.Screen name="games/[id]" options={{ title: "" }} />
      <Stack.Screen
        name="games/[id]/screenshots"
        options={{ presentation: "fullScreenModal", title: "" }}
      />
    </Stack>
  );
}
