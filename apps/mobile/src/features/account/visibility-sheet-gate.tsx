import type { V1Profile } from "@bestats/core/api/v1/profile";
import { useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { useProfile } from "@/features/account/account";
import {
  clearVisibilitySheetHolds,
  holdVisibilitySheet,
  useVisibilityGateSignals,
} from "@/features/account/visibility-gate-signals";
import { useSession } from "@/lib/session";

/**
 * Opens the one time visibility sheet (spec 0043, AC-3) for a signed in user
 * with a username who has neither chosen nor dismissed it, once per user per
 * app session, and only when all of these hold: the profile was read from
 * the server after this gate mounted (never only the persisted copy, which
 * may predate a choice made on another phone), the launch animation is done,
 * the current route is inside the tabs (so no sign in, sign up, password or
 * other modal is up), and sign up is not running. It checks again on every
 * route change, so the sheet follows a modal that closes. Signing out forgets
 * who has seen it. It draws nothing.
 */
export function VisibilitySheetGate() {
  const router = useRouter();
  const segments = useSegments();
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const profile = useProfile(Boolean(session));
  const { signUpRunning, held, launchDone } = useVisibilityGateSignals();
  const data = profile.data;

  const due = visibilitySheetDue({
    userId,
    launchDone,
    signUpRunning,
    held,
    firstSegment: segments[0],
    freshProfile:
      profile.isSuccess && profile.isFetchedAfterMount && !profile.isFetching
        ? data
        : undefined,
  });

  useEffect(() => {
    if (!due || userId === null) return;
    holdVisibilitySheet(userId);
    router.push("/visibility-choice");
  }, [due, userId, router]);

  useEffect(() => {
    if (userId === null) clearVisibilitySheetHolds();
  }, [userId]);

  return null;
}

/**
 * The gate's whole rule (spec 0043, AC-3), pure so each case is tested on its
 * own. `freshProfile` is the profile only when it was read from the server
 * after the gate mounted and no read is running; otherwise undefined.
 */
export function visibilitySheetDue(input: {
  userId: string | null;
  launchDone: boolean;
  signUpRunning: boolean;
  held: ReadonlySet<string>;
  firstSegment: string | undefined;
  freshProfile: V1Profile | undefined;
}): boolean {
  const profile = input.freshProfile;
  return (
    input.userId !== null &&
    input.launchDone &&
    !input.signUpRunning &&
    !input.held.has(input.userId) &&
    input.firstSegment === "(tabs)" &&
    profile !== undefined &&
    Boolean(profile.username) &&
    !profile.visibilityChosen &&
    !profile.visibilityPromptDismissed
  );
}
