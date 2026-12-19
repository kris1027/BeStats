import type { V1Profile, V1Visibility } from "@bestats/core/api/v1/profile";
import { VISIBILITY_COPY, visibilityOption } from "@bestats/core/auth/messages";
import { useState } from "react";
import { AccessibilityInfo } from "react-native";
import {
  useSetVisibility,
  visibilityWriteError,
} from "@/features/account/account";
import type { VisibilitySection } from "@/features/account/native/account-form-model";

/**
 * The Profile visibility section's rules (spec 0043, AC-7, AC-8), through
 * `PUT /api/v1/me/profile/visibility`. Hidden with no username, since there
 * is no profile to show. While a save runs the control stays on the server's
 * value and is disabled (the tapped choice is only named as busy); a failure
 * leaves it there and the error joins the footer, so the screen never shows a
 * value the server did not confirm (AGENTS.md section 11, no false success). The first choice is announced, since the buttons it came from are
 * replaced by the segmented control under the screen reader.
 */
export function useVisibilitySection(
  profile: V1Profile | undefined,
  notice: string | null,
): VisibilitySection | null {
  const save = useSetVisibility();
  const [error, setError] = useState<string | null>(null);
  if (!profile?.username) return null;

  const chosen = profile.visibilityChosen;
  function choose(next: V1Visibility) {
    if (save.isPending) return;
    setError(null);
    save.mutate(next, {
      onSuccess: (result) => {
        if (!chosen) {
          AccessibilityInfo.announceForAccessibility(
            `${VISIBILITY_COPY.sectionTitle}: ${
              visibilityOption(result.visibility).label
            }`,
          );
        }
      },
      onError: (failure) => setError(visibilityWriteError(failure)),
    });
  }

  return {
    value: chosen ? profile.visibility : null,
    pending: save.isPending ? (save.variables ?? null) : null,
    onChoose: choose,
    error,
    notice: chosen ? null : notice,
  };
}
