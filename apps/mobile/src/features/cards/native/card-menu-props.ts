import type { MenuItem } from "@/ui/native/menu-item";

/** What the card's long press menu takes on each platform. */
export type CardMenuProps = {
  actions: readonly MenuItem[];
  expanded: boolean;
  onDismiss: () => void;
};
