import type { CardMenuProps } from "./card-menu-props";

/**
 * iOS draws a card's actions in Expo Router's native link menu beside its
 * preview (`features/cards/card-link.tsx`), so there is no second menu here
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 7).
 *
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function CardMenu(_props: CardMenuProps) {
  return null;
}
