import { followBadge } from "@bestats/core/people/follow";
import { NativeTabs } from "expo-router/native-tabs";

import {
  useRefreshRequestsOnReturn,
  useWaitingRequests,
} from "@/features/people/follows";
import { useSession } from "@/lib/session";
import { tokenColor } from "@/ui/theme/token-vars";

/**
 * The app's bottom tabs (AGENTS.md section 1, public catalog and private
 * library; prompts/mobile-app-shell-catalog.md at v0.0.105, decision 3):
 * Home, Library, Account and Search, as the platform's own tab bar. Each tab
 * is a group of one shared folder, so every tab keeps its own stack and a
 * title opened from Search goes back to Search. The tabs are static, as
 * NativeTabs needs; Library and Account show their signed out states inside.
 * Only the badge on Account changes: how many follow requests wait (spec 0046,
 * AC-14). It is always there and hidden when there is nothing to show, so the
 * tabs never remount for it.
 */
export default function TabsLayout() {
  const { session } = useSession();
  const badge = followBadge(useWaitingRequests(Boolean(session)));
  useRefreshRequestsOnReturn();
  return (
    <NativeTabs tintColor={tokenColor("color-primary")}>
      <NativeTabs.Trigger name="(index)">
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(library)">
        <NativeTabs.Trigger.Icon sf="books.vertical.fill" md="video_library" />
        <NativeTabs.Trigger.Label>Library</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(account)">
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
        <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Badge hidden={badge === null}>
          {badge ?? undefined}
        </NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      {/* Last, as the search role asks: on iOS 26 and later it becomes the
          separate glass search button that opens Search's search bar
          (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 10). */}
      <NativeTabs.Trigger name="(search)" role="search">
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
        <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
