import {
  type AuthActionState,
  failure,
  fromZodError,
  IDLE_STATE,
} from "@bestats/core/auth/action-state";
import {
  ACCOUNT_COPY,
  AUTH_OUTCOME,
  AUTH_PANEL_COPY,
  signInNoticeCopy,
} from "@bestats/core/auth/messages";
import { signInSchema } from "@bestats/core/auth/schemas";
import { SIGN_IN_ACTION_LABEL } from "@bestats/core/tracking/messages";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { authErrorOutcome } from "@/features/auth/auth-errors";
import { whileBusy } from "@/features/auth/while-busy";
import { getPublicEnv } from "@/lib/env";
import { useSession } from "@/lib/session";
import { getSupabase } from "@/lib/supabase";
import { formAlert, refusalWords, useAnnounceRefusal } from "@/ui/form-alert";
import { NativeForm } from "@/ui/native/native-form";

/**
 * Email and password sign in (spec 0033, AC-11; child 0036), straight to
 * Supabase Auth with the rules (`signInSchema`) and copy the old web page used.
 * The password never passes through BeStats' own server. Forgot password
 * shows only while the build can send email
 * (`EXPO_PUBLIC_AUTH_EMAIL_DELIVERY`), and a finished reset arrives with
 * core's `?notice=` value, the notice the old web sign in page shared
 * (prompts/mobile-deep-links.md at v0.0.105, decisions 6 and 8).
 *
 * It opens as a modal over the tabs, so signing in closes it and leaves you
 * on the screen that asked (prompts/mobile-app-shell-catalog.md at v0.0.105, decision 3).
 * The session is Supabase Auth's, never a BeStats password store (AGENTS.md
 * section 11).
 */
export function SignInScreen() {
  const { session, notice, clearNotice } = useSession();
  const router = useRouter();
  const params = useLocalSearchParams<{ notice?: string }>();
  const linkNotice = signInNoticeCopy(params.notice);
  const emailDelivery = getPublicEnv().EXPO_PUBLIC_AUTH_EMAIL_DELIVERY;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, setState] = useState<AuthActionState>(IDLE_STATE);
  const [busy, setBusy] = useState(false);
  useAnnounceRefusal(refusalWords(state));

  if (session) return <CloseSignIn />;

  async function submit() {
    setState(IDLE_STATE);
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setState(fromZodError(parsed.error));
      return;
    }
    await whileBusy(
      setBusy,
      async () => {
        const { error: authError } =
          await getSupabase().auth.signInWithPassword(parsed.data);
        // The web's sign in marks no field on a refusal: naming the wrong one
        // would tell a stranger which half matched (spec 0005, AC-2).
        if (authError) setState(failure(authErrorOutcome(authError)));
        else clearNotice();
      },
      () => setState(failure(AUTH_OUTCOME.unexpected)),
    );
  }

  return (
    <NativeForm
      model={{
        intro: AUTH_PANEL_COPY.signIn,
        notices: [notice, linkNotice].filter((line): line is string =>
          Boolean(line),
        ),
        alert: formAlert(state),
        locked: busy,
        fields: [
          {
            id: "email",
            label: "Email",
            kind: "email",
            value: email,
            onChange: setEmail,
            error: state.fieldErrors?.email,
          },
          {
            id: "password",
            label: "Password",
            kind: "current-password",
            value: password,
            onChange: setPassword,
            error: state.fieldErrors?.password,
            submits: true,
          },
        ],
        submit: { label: SIGN_IN_ACTION_LABEL, busy, onPress: submit },
        links: [
          ...(emailDelivery === "on"
            ? [
                {
                  label: "Forgot password?",
                  onPress: () => router.push("/forgot-password"),
                },
              ]
            : []),
          {
            label: ACCOUNT_COPY.createAccount,
            onPress: () => router.replace("/sign-up"),
          },
        ],
      }}
    />
  );
}

/**
 * Closes the modal once signed in, or opens Home when nothing is under it.
 *
 * Only while Sign in is the screen in front: a reset link opened from the
 * mail app lands on top of an open Sign in, and its code exchange signs in,
 * so closing then would pop the reset screen instead of this one
 * (prompts/mobile-deep-links.md at v0.0.105, simulator check).
 */
function CloseSignIn() {
  const focused = useIsFocused();
  const router = useRouter();
  useEffect(() => {
    if (!focused) return;
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [focused, router]);
  return null;
}
