/** One action of a native menu, already bound to what it does. */
export type MenuItem = {
  id: string;
  title: string;
  destructive?: boolean;
  disabled?: boolean;
  onPress: () => void;
};
