import type { ReactElement } from "react";

import type { GroupedRow } from "./grouped-rows-props";

/** One catalog's credit: its logo link, drawn by React Native, and notice. */
export type AboutCredit = { logo: ReactElement; text: string };

/** What the native About screen draws, built in `features/account/about-screen.tsx`. */
export type AboutFormProps = {
  version: string;
  /** The icon key, React Native's own (it draws the app's SVG marks). */
  iconKey: ReactElement;
  tmdb: AboutCredit;
  igdb: AboutCredit;
  legal: GroupedRow[];
  credit: { prefix: string; handle: string; hint: string; onPress: () => void };
};
