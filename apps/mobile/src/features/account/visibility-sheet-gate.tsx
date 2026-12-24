import type { V1Profile } from "@bestats/core/api/v1/profile";
import { VISIBILITY_COPY } from "@bestats/core/auth/messages";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSegments } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  dismissVisibilityPrompt,
  profileKey,
  useProfile,
} from "@/features/account/account";
import {
  clearVisibilitySheetHolds,
  holdVisibilitySheet,
  setSheetSettled,
  useVisibilityGateSignals,
} from "@/features/account/visibility-gate-signals";
import { forgetWaitingFollow } from "@/features/people/waiting-follow";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useToast } from "@/ui/toast";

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
 *
 * It also turns every close that no choice settled (Not now, a swipe, a tap
 * outside, Android back) into the saved dismissal (AC-5), by watching the
 * route leave the sheet: an unmount is no such signal, since React may mount
 * a screen twice in development, and this native stack has no `beforeRemove`
 * to read. Every one of those closes pops back to the page the sheet opened
 * over, so only a close that lands there counts; an app link that moves the
 * route elsewhere while the sheet is up sends nothing, and the question comes
 * back on the next launch, never saved for good on a choice nobody made
 * (AGENTS.md section 11). A link to that very same page still counts. A failed
 * dismissal only says the question comes back next time; a sign out sends
 * none.
 */
export function VisibilitySheetGate() {
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const client = useQueryClient();
  const toast = useToast();
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const profile = useProfile(Boolean(session), { fresh: true });
  const { signUpRunning, held, launchDone, sheetSettled } =
    useVisibilityGateSignals();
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

  // The page the sheet opened over, where every real close lands again.
  const openedOver = useRef<string | null>(null);
  useEffect(() => {
    if (!due || userId === null) return;
    openedOver.current = pathname;
    holdVisibilitySheet(userId);
    setSheetSettled(false);
    router.push("/visibility-choice");
  }, [due, userId, router, pathname]);

  const onSheet = segments[0] === "visibility-choice";
  const [sheetUp, setSheetUp] = useState(false);
  const onSheetClosed = useEffectEvent(() => {
    const landedBack = pathname === openedOver.current;
    // Forgotten once this sheet is really closed: Follow opens the same sheet
    // later, maybe over the same page, and closing that one is no Not now
    // (spec 0046, AC-5). An app link over the sheet leaves it open below.
    if (landedBack || sheetSettled) openedOver.current = null;
    if (!landedBack || sheetSettled || userId === null) return;
    dismissVisibilityPrompt().then(
      () => client.invalidateQueries({ queryKey: profileKey }),
      (failure: unknown) => {
        if (failure instanceof ApiError && failure.code === "unauthenticated") {
          return;
        }
        toast.show({
          id: "visibility-prompt",
          message: VISIBILITY_COPY.dismissFailed,
        });
      },
    );
  });
  useEffect(() => {
    if (onSheet) {
      setSheetUp(true);
      return;
    }
    if (!sheetUp) return;
    setSheetUp(false);
    onSheetClosed();
  }, [onSheet, sheetUp]);

  useEffect(() => {
    if (userId !== null) return;
    clearVisibilitySheetHolds();
    forgetWaitingFollow();
  }, [userId]);

  return null;
}

/**
 * The gate's whole rule (spec 0043, AC-3), pure so each case is tested on its
 * own. `freshProfile` is the profile only when it was read from the server
 * after the gate mounted and no read is running; otherwise undefined. A stale
 * copy could ask someone who already chose on another phone, so only the
 * server's answer decides (AGENTS.md section 7, the owner chooses).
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
