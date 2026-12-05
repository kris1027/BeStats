/** One action of a card's Android menu, already bound to its write. */
export type CardMenuAction = {
  id: string;
  title: string;
  destructive?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/** What the card's long press menu takes on each platform. */
export type CardMenuProps = {
  actions: readonly CardMenuAction[];
  expanded: boolean;
  onDismiss: () => void;
};
