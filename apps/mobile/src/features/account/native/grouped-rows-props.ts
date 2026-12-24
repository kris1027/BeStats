/** One row of a native grouped list that opens a screen or a page. */
export type GroupedRow = {
  label: string;
  /** A short value before the chevron, such as a count. */
  value?: string;
  /** The whole row as it is heard, when a value alone would not make sense. */
  spoken?: string;
  onPress: () => void;
  /** "link" for a page that opens in the browser. */
  role?: "button" | "link";
  hint?: string;
  tone?: "default" | "destructive";
};
