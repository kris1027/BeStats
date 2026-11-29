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
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { AuthIntro } from "@/components/auth-intro";
import { FormAlert, FormField } from "@/components/form-field";
import { PlatformButton } from "@/components/native/platform-button";
import { Notice } from "@/components/notice";
import { authErrorOutcome } from "@/lib/auth-errors";
import { getPublicEnv } from "@/lib/env";
import { useSession } from "@/lib/session";
import { getSupabase } from "@/lib/supabase";

/**
 * Email and password sign in (spec 0033, AC-11; child 0036), straight to
 * Supabase Auth with the same rules (`signInSchema`) and copy as the web.
 * The password never passes through BeStats' own server. Forgot password
 * shows only while the build can send email
 * (`EXPO_PUBLIC_AUTH_EMAIL_DELIVERY`), exactly as on the web, and a finished
 * reset arrives with core's `?notice=` value, the web's sign in notice
 * (prompts/mobile-deep-links.md, decisions 6 and 8).
 *
 * It opens as a modal over the tabs, so signing in closes it and leaves you
 * on the screen that asked (prompts/mobile-app-shell-catalog.md, decision 3).
 */
export default function SignIn() {
  const { session, notice, clearNotice } = useSession();
  const router = useRouter();
  const params = useLocalSearchParams<{ notice?: string }>();
  const linkNotice = signInNoticeCopy(params.notice);
  const emailDelivery = getPublicEnv().EXPO_PUBLIC_AUTH_EMAIL_DELIVERY;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, setState] = useState<AuthActionState>(IDLE_STATE);
  const [busy, setBusy] = useState(false);

  if (session) return <CloseSignIn />;

  async function submit() {
    setState(IDLE_STATE);
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setState(fromZodError(parsed.error));
      return;
    }
    setBusy(true);
    try {
      const { error: authError } = await getSupabase().auth.signInWithPassword(
        parsed.data,
      );
      // The web's sign in marks no field on a refusal: naming the wrong one
      // would tell a stranger which half matched (spec 0005, AC-2).
      if (authError) setState(failure(authErrorOutcome(authError)));
      else clearNotice();
    } catch {
      setState(failure(AUTH_OUTCOME.unexpected));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1"
    >
      <ScrollView
        contentContainerClassName="gap-5 px-4 py-6"
        keyboardShouldPersistTaps="handled"
      >
        <AuthIntro copy={AUTH_PANEL_COPY.signIn} />
        {notice ? <Notice message={notice} /> : null}
        {linkNotice ? <Notice message={linkNotice} /> : null}
        <FormField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={state.fieldErrors?.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
        />
        <FormField
          label="Password"
          secure
          value={password}
          onChangeText={setPassword}
          error={state.fieldErrors?.password}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        {emailDelivery === "on" ? (
          <PlatformButton
            label="Forgot password?"
            onPress={() => router.push("/forgot-password")}
          />
        ) : null}
        <FormAlert state={state} />
        <PlatformButton
          variant="primary"
          label={SIGN_IN_ACTION_LABEL}
          busy={busy}
          onPress={submit}
        />
        <PlatformButton
          label={ACCOUNT_COPY.createAccount}
          onPress={() => router.replace("/sign-up")}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/**
 * Closes the modal once signed in, or opens Home when nothing is under it.
 *
 * Only while Sign in is the screen in front: a reset link opened from the
 * mail app lands on top of an open Sign in, and its code exchange signs in,
 * so closing then would pop the reset screen instead of this one
 * (prompts/mobile-deep-links.md, simulator check).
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
