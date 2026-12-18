import type { V1Profile, V1Visibility } from "@bestats/core/api/v1/profile";
import {
  AUTH_MESSAGES,
  AUTH_OUTCOME,
  VISIBILITY_COPY,
} from "@bestats/core/auth/messages";
import { useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useSetVisibility } from "@/features/account/account";
import type { VisibilitySection } from "@/features/account/native/account-form-model";
import { ApiError } from "@/lib/api";

/**
 * The Profile visibility section's rules (spec 0043, AC-7, AC-8), through
 * `PUT /api/v1/me/profile/visibility`. Hidden with no username, since there
 * is no profile to show. While a save runs the tapped value is shown busy
 * and disabled; a failure drops it, so the control falls back to the server's
 * value and the error joins the footer (AGENTS.md section 11, no false
 * success). The first choice is announced, since the buttons it came from are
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
              result.visibility === "public"
                ? VISIBILITY_COPY.publicLabel
                : VISIBILITY_COPY.privateLabel
            }`,
          );
        }
      },
      onError: (failure) =>
        setError(
          failure instanceof ApiError
            ? failure.message
            : AUTH_MESSAGES[AUTH_OUTCOME.unexpected],
        ),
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
