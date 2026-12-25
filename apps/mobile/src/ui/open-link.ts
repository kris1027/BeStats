import * as Linking from "expo-linking";

import { useToast } from "@/ui/toast";

/** What the toast says when the phone refuses to open a link. */
export const OPEN_LINK_FAILED = "Could not open the link.";

/**
 * Opens an outside link (a trailer, Where to watch, a legal page) and says so
 * when the phone cannot: `Linking.openURL` rejects when no app takes the URL,
 * and a button that does nothing and says nothing is a silent failure
 * (AGENTS.md section 11; prompts/mobile-look-review-fixes.md at v0.0.105, decision 1).
 * The toast never names the URL. A URL built from config can be passed as a
 * function, so a missing value fails into the same toast, not a throw.
 *
 * @returns Opens the link. Its `onFailed` replaces the toast, for a caller that
 *   can say what to do instead (spec 0047, AC-14).
 */
export function useOpenLink(): (
  url: string | (() => string),
  onFailed?: () => void,
) => void {
  const toast = useToast();
  return (url, onFailed) => {
    Promise.resolve()
      .then(() => Linking.openURL(typeof url === "function" ? url() : url))
      .catch(() => {
        if (onFailed) return onFailed();
        toast.show({ id: "open-link", message: OPEN_LINK_FAILED });
      });
  };
}
