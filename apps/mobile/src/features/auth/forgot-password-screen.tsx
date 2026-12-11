import {
  type AuthActionState,
  failure,
  fromZodError,
  IDLE_STATE,
} from "@bestats/core/auth/action-state";
import {
  AUTH_OUTCOME,
  AUTH_PANEL_COPY,
  RECOVERY_UNAVAILABLE_MESSAGE,
  RESET_LINK_PHONE_NOTE,
  RESET_REQUESTED_MESSAGE,
} from "@bestats/core/auth/messages";
import { emailOnlySchema } from "@bestats/core/auth/schemas";
import { appResetRedirectUrl } from "@bestats/core/links/app-links";
import { useState } from "react";
import { authErrorOutcome } from "@/features/auth/auth-errors";
import { whileBusy } from "@/features/auth/while-busy";
import { getPublicEnv } from "@/lib/env";
import { getSupabase } from "@/lib/supabase";
import { formAlert, refusalWords, useAnnounceRefusal } from "@/ui/form-alert";
import { NativeForm } from "@/ui/native/native-form";

/**
 * Ask for a password reset email from the phone (spec 0033, child 0036),
 * the web's `requestPasswordResetAction` with the request going straight to
 * Supabase Auth.
 *
 * The link comes back to `/reset-password/app`, never the web's
 * `/auth/callback`, because the client runs PKCE: the proof that redeems the
 * code stays on this phone (prompts/mobile-deep-links.md at v0.0.105, decisions 6 and 7).
 * Like the web, any answer but a rate limit reads as "on its way", so the
 * screen never tells whether an address has an account. While the build
 * sends no email it shows the same notice as the web and no form, never a
 * false success (AGENTS.md section 11).
 */
export function ForgotPasswordScreen() {
  const env = getPublicEnv();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<AuthActionState>(IDLE_STATE);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  useAnnounceRefusal(refusalWords(state));

  if (env.EXPO_PUBLIC_AUTH_EMAIL_DELIVERY === "off") {
    return (
      <NativeForm
        model={{
          intro: {
            title: AUTH_PANEL_COPY.forgotPassword.title,
            description: RECOVERY_UNAVAILABLE_MESSAGE,
          },
          notices: [],
          alert: null,
          locked: false,
          fields: [],
          submit: null,
          links: [],
        }}
      />
    );
  }

  async function submit() {
    setState(IDLE_STATE);
    setSent(false);
    const parsed = emailOnlySchema.safeParse({ email });
    if (!parsed.success) {
      setState(fromZodError(parsed.error));
      return;
    }
    const redirectTo = appResetRedirectUrl(env.EXPO_PUBLIC_API_BASE_URL);
    if (!redirectTo) {
      setState(failure(AUTH_OUTCOME.unexpected));
      return;
    }
    await whileBusy(
      setBusy,
      async () => {
        const { error: authError } =
          await getSupabase().auth.resetPasswordForEmail(parsed.data.email, {
            redirectTo,
          });
        // Only a rate limit is shown, exactly as on the web, so the answer
        // never reveals whether the address has an account.
        if (
          authError &&
          authErrorOutcome(authError) === AUTH_OUTCOME.rateLimited
        )
          setState(failure(AUTH_OUTCOME.rateLimited));
        else setSent(true);
      },
      () => setState(failure(AUTH_OUTCOME.unexpected)),
    );
  }

  return (
    <NativeForm
      model={{
        intro: {
          title: AUTH_PANEL_COPY.forgotPassword.title,
          description: `${AUTH_PANEL_COPY.forgotPassword.description} ${RESET_LINK_PHONE_NOTE}`,
        },
        notices: [],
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
            submits: true,
          },
        ],
        done: sent ? RESET_REQUESTED_MESSAGE : null,
        submit: { label: "Send the reset link", busy, onPress: submit },
        links: [],
      }}
    />
  );
}
