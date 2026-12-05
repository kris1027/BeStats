/** One row of a native grouped list that opens a screen or a page. */
export type GroupedRow = {
  label: string;
  onPress: () => void;
  /** "link" for a page that opens in the browser. */
  role?: "button" | "link";
  hint?: string;
  tone?: "default" | "destructive";
};
