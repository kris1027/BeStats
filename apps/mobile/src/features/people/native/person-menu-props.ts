/** One action of the menu about a person, already bound to them. */
export type PersonMenuItem = {
  id: string;
  title: string;
  destructive?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/** What a list row's "..." button takes on each platform. */
export type PersonMenuProps = {
  /** The button's name for a screen reader, which says whom it is about. */
  label: string;
  /** Whose row this is, since the list reuses its rows for other people. */
  personId: string;
  items: readonly PersonMenuItem[];
};
