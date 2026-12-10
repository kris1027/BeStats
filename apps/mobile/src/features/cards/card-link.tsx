import { useRecyclingState } from "@shopify/flash-list";
import { type Href, Link } from "expo-router";
import type { ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";

import type { CardMenuItem } from "@/features/cards/catalog-card-actions";
import { CardMenu } from "@/features/cards/native/card-menu";
import { HEADER_BACKGROUND } from "@/ui/theme/stack-options";

/** One menu entry, ready to run: a card's menu item with its write bound. */
export type MenuEntry = Omit<CardMenuItem<unknown>, "write"> & {
  onPress: () => void;
};

/**
 * Binds each menu item's write to the card's mutation, so `CardLink` never
 * knows which write a type uses (apps/mobile/AGENTS.md, Catalog card
 * actions; prompts/mobile-look-card-actions.md at v0.0.105).
 */
export function wire<TWrite>(
  menu: CardMenuItem<TWrite>[],
  run: (write: TWrite) => void,
): MenuEntry[] {
  return menu.map(({ write, ...entry }) => ({
    ...entry,
    onPress: () => run(write),
  }));
}

/**
 * One stable string per destination, the key a recycled card's menu resets
 * on (apps/mobile/AGENTS.md, FlashList rule; scope M7). A link object's
 * params are sorted, so the same title never reads as a new card because
 * its params came in another order.
 */
export function hrefKey(href: Href): string {
  if (typeof href === "string") return href;
  const params = Object.entries(href.params ?? {}).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  return `${href.pathname}?${JSON.stringify(params)}`;
}

/**
 * The link every poster card is (prompts/mobile-look-library.md at v0.0.105, decision
 * 4): a tap opens the title, a long press peeks at it on iOS and, with a
 * `menu`, offers the card's actions as the native menu: Expo Router's link
 * menu on iOS, Material's dropdown menu on Android
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 7), and
 * screen reader actions on both. The catalog and library cards share it
 * so their menus never drift apart (apps/mobile/AGENTS.md, Catalog card
 * actions). `children` is the card as drawn, one accessible element named by
 * `label`, reachable by keyboard and screen reader (AGENTS.md section 3).
 * On iOS that element is a plain `View` around the link, because
 * `Link.Trigger` mounts the card inside a native `display: contents` view
 * that iOS accessibility never walks into, which left every card out of
 * VoiceOver's reach (prompts/mobile-verify-findings.md, decision 1); a
 * double tap still lands on the `Pressable` under it.
 */
export function CardLink({
  href,
  title,
  label,
  width,
  menu,
  children,
}: {
  href: Href;
  /** The title's name, the iOS menu's heading. */
  title: string;
  label: string;
  width: number;
  menu?: MenuEntry[];
  children: ReactNode;
}) {
  const enabled = menu?.filter((entry) => !entry.disabled) ?? [];
  // A FlashList reuses this card for another title as you scroll (scope M7),
  // so the open menu resets when the link changes and never reopens on a
  // different card. Outside a list it acts as `useState`.
  const [menuOpen, setMenuOpen] = useRecyclingState(false, [hrefKey(href)]);
  // Checked here, not by `CardMenu`'s file suffix: on iOS the long press
  // belongs to `Link.Menu`, so the trigger must not claim it, and the tests
  // swap `Platform.OS` to reach the Android path under one module map.
  const androidMenu = Platform.OS === "android" && enabled.length > 0;

  const a11y = {
    accessibilityRole: "link" as const,
    accessibilityLabel: label,
    accessibilityActions: enabled.map((entry) => ({
      name: entry.id,
      label: entry.title,
    })),
    onAccessibilityAction: ({
      nativeEvent,
    }: {
      nativeEvent: { actionName: string };
    }) =>
      enabled.find((entry) => entry.id === nativeEvent.actionName)?.onPress(),
  };
  const ios = Platform.OS === "ios";

  const trigger = (
    <Pressable
      {...(ios ? { accessible: false } : a11y)}
      onLongPress={androidMenu ? () => setMenuOpen(true) : undefined}
      style={({ pressed }) => ({ width, opacity: pressed ? 0.85 : 1 })}
      className="gap-2.5"
    >
      {children}
      {androidMenu && menu ? (
        <CardMenu
          actions={menu}
          expanded={menuOpen}
          onDismiss={() => setMenuOpen(false)}
        />
      ) : null}
    </Pressable>
  );

  // Every card peeks at its title on a long press (iOS only); the menu
  // joins it once the card's state is known (decisions 6 and 7).
  const link = (
    <Link href={href} asChild>
      <Link.Trigger>{trigger}</Link.Trigger>
      {menu ? (
        <Link.Menu title={title}>
          {menu.map((entry) => (
            <Link.MenuAction
              key={entry.id}
              title={entry.title}
              destructive={entry.destructive}
              disabled={entry.disabled}
              onPress={entry.onPress}
            />
          ))}
        </Link.Menu>
      ) : null}
      {/* Screens are transparent over the stack's page background, which
          a preview does not get, so it takes the page's colour as the header
          shows it. */}
      <Link.Preview style={{ backgroundColor: HEADER_BACKGROUND }} />
    </Link>
  );
  if (!ios) return link;
  return (
    <View accessible {...a11y} style={{ width }}>
      {link}
    </View>
  );
}
