import {
  type AuthActionState,
  IDLE_STATE,
} from "@bestats/core/auth/action-state";
import {
  ACCOUNT_COPY,
  CHANGE_PASSWORD_COPY,
} from "@bestats/core/auth/messages";
import { PASSWORD_HINT_SENTENCE } from "@bestats/core/auth/schemas";
import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { BackHandler } from "react-native";
import { changePassword } from "@/features/account/password";
import { useSession } from "@/lib/session";
import { LoadingState, SignedOutState } from "@/ui/centered-state";
import { formAlert, refusalWords, useAnnounceRefusal } from "@/ui/form-alert";
import { NativeForm } from "@/ui/native/native-form";
import { useToast } from "@/ui/toast";

/**
 * Change password, pushed from the Account tab's row
 * (prompts/mobile-look-account.md at v0.0.105, decision 3), the web's change password
 * section on the phone: Current password, New password and Confirm, through
 * `changePassword`, which checks the current one without touching this
 * phone's session.
 *
 * While it saves the screen ignores Back (header button hidden, swipe back
 * off, Android's Back swallowed), as Delete account does, so nobody leaves
 * wondering whether it happened. Only Supabase's yes clears the fields, goes
 * back and shows the toast; every refusal stays here, under the field it
 * belongs to or as a form level alert (AGENTS.md section 11).
 */
export function ChangePasswordScreen() {
  const router = useRouter();
  const toast = useToast();
  const { session, loading } = useSession();
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [state, setState] = useState<AuthActionState>(IDLE_STATE);
  const [busy, setBusy] = useState(false);
  // Set before the first await, so a second submit in the same frame (the
  // Confirm field's Return and the button) sees it before `busy` re-renders.
  const submitting = useRef(false);

  useEffect(() => {
    if (!busy) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, [busy]);
  useAnnounceRefusal(refusalWords(state));

  if (loading) return <LoadingState label="Loading" />;
  if (!session) {
    return <SignedOutState description={ACCOUNT_COPY.signedOutManage} />;
  }

  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setState(IDLE_STATE);
    setBusy(true);
    // The promise's own `finally` releases the form, since React Compiler
    // cannot compile a `try` with no `catch`
    // (prompts/react-compiler-expo-image.md, decision 2).
    const result = await changePassword({
      currentPassword,
      password,
      confirmPassword,
    }).finally(() => {
      submitting.current = false;
      setBusy(false);
    });
    if (result.status !== "success") {
      setState(result);
      return;
    }
    setCurrentPassword("");
    setPassword("");
    setConfirmPassword("");
    toast.show({ id: "password", message: CHANGE_PASSWORD_COPY.changed });
    if (router.canGoBack()) router.back();
    else router.replace("/account");
  }

  return (
    <>
      <Stack.Screen
        options={{ headerBackVisible: !busy, gestureEnabled: !busy }}
      />
      <NativeForm
        model={{
          intro: { description: CHANGE_PASSWORD_COPY.description },
          notices: [],
          alert: formAlert(state),
          locked: busy,
          fields: [
            {
              id: "current",
              label: CHANGE_PASSWORD_COPY.currentLabel,
              kind: "current-password",
              placeholder: CHANGE_PASSWORD_COPY.currentPlaceholder,
              value: currentPassword,
              onChange: setCurrentPassword,
              error: state.fieldErrors?.currentPassword,
            },
            {
              id: "new",
              label: CHANGE_PASSWORD_COPY.newLabel,
              kind: "new-password",
              hint: PASSWORD_HINT_SENTENCE,
              value: password,
              onChange: setPassword,
              error: state.fieldErrors?.password,
            },
            {
              id: "confirm",
              label: CHANGE_PASSWORD_COPY.confirmLabel,
              kind: "new-password",
              placeholder: CHANGE_PASSWORD_COPY.confirmPlaceholder,
              value: confirmPassword,
              onChange: setConfirmPassword,
              error: state.fieldErrors?.confirmPassword,
              submits: true,
            },
          ],
          submit: { label: CHANGE_PASSWORD_COPY.button, busy, onPress: submit },
          links: [],
        }}
      />
    </>
  );
}
