import {
  ACCOUNT_COPY,
  DELETE_ACCOUNT_CONFIRM_WORD,
  DELETE_ACCOUNT_COPY,
} from "@bestats/core/auth/messages";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { BackHandler } from "react-native";
import { deleteOwnAccount } from "@/features/account/account";
import { ApiError, updateMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { LoadingState, SignedOutState } from "@/ui/centered-state";
import { useAnnounceRefusal } from "@/ui/form-alert";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { NativeForm } from "@/ui/native/native-form";
import { useToast } from "@/ui/toast";

/**
 * Delete account (spec 0033, child 0036; AC-12;
 * prompts/mobile-account-deletion.md at v0.0.105, decision 6), restyled as the web's
 * Delete section: the warning in a native form section under the heading in the
 * destructive colour (prompts/mobile-look-account.md at v0.0.105, decision 8).
 *
 * The button stays disabled until the field holds exactly `DELETE`, the rule
 * the server checks again. While the call runs the screen ignores Back: the
 * header button is hidden, the swipe back is off and Android's hardware Back
 * is swallowed, so nobody leaves wondering whether it happened. Only the
 * server's 204 ends the session on this phone, wipes every private query and
 * returns to the Account tab with a toast; any failure stays here with the
 * "still here" copy and the session kept (AGENTS.md section 11). An expired
 * session follows the app's usual path (sign out with its notice).
 */
export function DeleteAccountScreen() {
  const router = useRouter();
  const toast = useToast();
  const { session, loading, endLocalSession } = useSession();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!busy) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, [busy]);
  useAnnounceRefusal(error);

  if (loading) return <LoadingState label="Loading" />;
  if (!session && !busy) {
    return <SignedOutState description={ACCOUNT_COPY.signedOutManage} />;
  }

  async function confirm() {
    if (typed !== DELETE_ACCOUNT_CONFIRM_WORD) return;
    setError(null);
    setBusy(true);
    try {
      await deleteOwnAccount();
    } catch (caught) {
      setBusy(false);
      // A 401 already signed out with its notice; anything else keeps you
      // signed in, with the copy that says the account is still there.
      if (!(caught instanceof ApiError && caught.code === "unauthenticated")) {
        setError(updateMessage(caught) ?? DELETE_ACCOUNT_COPY.failed);
      }
      return;
    }
    await endLocalSession();
    toast.show({ id: "account", message: DELETE_ACCOUNT_COPY.deleted });
    if (router.canGoBack()) router.back();
    else router.replace("/account");
  }

  const armed = typed === DELETE_ACCOUNT_CONFIRM_WORD;

  return (
    <>
      <Stack.Screen
        options={{
          title: DELETE_ACCOUNT_COPY.heading,
          headerBackVisible: !busy,
          gestureEnabled: !busy,
        }}
      />
      <NativeForm
        model={{
          intro: {
            title: DELETE_ACCOUNT_COPY.heading,
            description: DELETE_ACCOUNT_COPY.warning,
            tone: "destructive",
          },
          notices: [],
          alert: error,
          locked: busy,
          fields: [
            {
              id: "confirm",
              label: DELETE_ACCOUNT_COPY.confirmLabel,
              kind: "confirm-word",
              value: typed,
              onChange: setTyped,
            },
          ],
          submit: {
            label: DELETE_ACCOUNT_COPY.button,
            busy,
            disabled: !armed,
            destructive: true,
            onPress: confirm,
            confirm: {
              title: NATIVE_COPY.deleteAccountQuestion,
              message: DELETE_ACCOUNT_COPY.warning,
              action: DELETE_ACCOUNT_COPY.button,
            },
          },
          links: [],
        }}
      />
    </>
  );
}
