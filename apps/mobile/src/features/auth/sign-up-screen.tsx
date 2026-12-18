import type { V1Visibility } from "@bestats/core/api/v1/profile";
import {
  type AuthActionState,
  failure,
  fromZodError,
  IDLE_STATE,
} from "@bestats/core/auth/action-state";
import { isAlreadyRegistered } from "@bestats/core/auth/auth-error";
import {
  ACCOUNT_COPY,
  ACCOUNT_NOTICE,
  AUTH_OUTCOME,
  AUTH_PANEL_COPY,
  VISIBILITY_COPY,
} from "@bestats/core/auth/messages";
import {
  PASSWORD_HINT_SENTENCE,
  signUpSchema,
} from "@bestats/core/auth/schemas";
import {
  USERNAME_HINT,
  USERNAME_MAX_LENGTH,
} from "@bestats/core/auth/username";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  profileKey,
  putUsername,
  putVisibility,
} from "@/features/account/account";
import {
  holdVisibilitySheet,
  setSignUpRunning,
} from "@/features/account/visibility-gate-signals";
import { newPasswordFailure } from "@/features/auth/auth-errors";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { getSupabase } from "@/lib/supabase";
import { whileBusy } from "@/lib/while-busy";
import { formAlert, refusalWords, useAnnounceRefusal } from "@/ui/form-alert";
import { NativeForm } from "@/ui/native/native-form";

/**
 * Create an account on the phone (spec 0035, Sign up on mobile;
 * prompts/mobile-account-deletion.md at v0.0.105, decision 8), the web action's steps
 * with the password going only to Supabase Auth, its rules and copy from core
 * (AGENTS.md sections 5 and 7):
 *
 * 1. `signUpSchema` from core, the web's rules and copy.
 * 2. `username_available` as anon, so a taken name never leaves behind an
 *    account without one; an error is never read as available.
 * 3. `supabase.auth.signUp`.
 * 4. `PUT /api/v1/me/profile` with the name, the same claim command as the
 *    web. If someone took it in between, the account stays and the Account
 *    tab opens with the taken notice, as the web sends you to `/account`.
 * 5. `PUT /api/v1/me/profile/visibility` with the Profile visibility picked in
 *    the form, Public when it opens (spec 0043, AC-1, AC-2; the owner's
 *    choice, rationale.md, Art. 25 assessment). Only after a claimed name,
 *    since the database refuses a choice without one. A failed save never
 *    undoes the account: it stays private and unchosen, Account opens with
 *    its notice, and the one time sheet stays shut for the session. The
 *    profile reloads only after this last step.
 *
 * No session from step 3 means the project asks for email confirmation,
 * which today's config does not and the app cannot finish without deep links
 * (5e), so it says sign up is unavailable, exactly as the web does while no
 * email is sent (spec 0018, AC-11).
 */
export function SignUpScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { clearNotice } = useSession();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visibility, setVisibility] = useState<V1Visibility>("public");
  const [state, setState] = useState<AuthActionState>(IDLE_STATE);
  const [registered, setRegistered] = useState(false);
  const [busy, setBusy] = useState(false);
  useAnnounceRefusal(refusalWords(state));

  async function submit() {
    setState(IDLE_STATE);
    setRegistered(false);
    const parsed = signUpSchema.safeParse({ username, email, password });
    if (!parsed.success) {
      setState(fromZodError(parsed.error));
      return;
    }
    setSignUpRunning(true);
    await whileBusy(
      setBusy,
      async () => {
        const supabase = getSupabase();
        const { data: available, error: availabilityError } =
          await supabase.rpc("username_available", {
            p_username: parsed.data.username,
          });
        if (availabilityError) {
          setState(failure(AUTH_OUTCOME.signUpUnavailable));
          return;
        }
        if (!available) {
          setState(failure(AUTH_OUTCOME.usernameTaken, ["username"]));
          return;
        }

        const { data, error: authError } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (isAlreadyRegistered(authError, data.user)) {
          setState(failure(AUTH_OUTCOME.alreadyRegistered));
          setRegistered(true);
          return;
        }
        if (authError) {
          setState(newPasswordFailure(authError));
          return;
        }
        if (!data.session) {
          setState(failure(AUTH_OUTCOME.signUpUnavailable));
          return;
        }

        clearNotice();
        const claim = await claimName(parsed.data.username);
        let notice = claim.notice;
        if (claim.claimed && !(await saveVisibility(visibility))) {
          notice = ACCOUNT_NOTICE.visibilityNotSaved;
          holdVisibilitySheet(data.session.user.id);
        }
        // The Account tab under this modal reads the profile as soon as the
        // session appears, before the claim lands, so read it again now.
        await queryClient.invalidateQueries({ queryKey: profileKey });
        if (router.canDismiss()) router.dismissAll();
        router.navigate(
          notice
            ? { pathname: "/account", params: { notice } }
            : { pathname: "/account" },
        );
      },
      () => setState(failure(AUTH_OUTCOME.unexpected)),
    );
    setSignUpRunning(false);
  }

  return (
    <NativeForm
      model={{
        intro: AUTH_PANEL_COPY.signUp,
        notices: [],
        alert: formAlert(state),
        locked: busy,
        fields: [
          {
            id: "username",
            label: "Username",
            kind: "username",
            hint: USERNAME_HINT,
            value: username,
            onChange: setUsername,
            error: state.fieldErrors?.username,
            maxLength: USERNAME_MAX_LENGTH,
          },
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
            kind: "new-password",
            hint: PASSWORD_HINT_SENTENCE,
            value: password,
            onChange: setPassword,
            error: state.fieldErrors?.password,
            submits: true,
          },
          {
            id: "visibility",
            label: VISIBILITY_COPY.sectionTitle,
            kind: "segmented",
            options: [
              { value: "public", label: VISIBILITY_COPY.publicLabel },
              { value: "private", label: VISIBILITY_COPY.privateLabel },
            ],
            value: visibility,
            onChange: (next) => setVisibility(next as V1Visibility),
            hint: `${
              visibility === "public"
                ? VISIBILITY_COPY.publicHint
                : VISIBILITY_COPY.privateHint
            } ${VISIBILITY_COPY.never}`,
          },
        ],
        submit: { label: "Create account", busy, onPress: submit },
        links: registered
          ? [
              {
                label: ACCOUNT_COPY.signInInstead,
                onPress: () => router.replace("/sign-in"),
              },
            ]
          : [],
      }}
    />
  );
}

/**
 * Claims the username for the new account. Gives the Account tab's notice
 * key when the name was taken in between; any other failure leaves the name
 * unclaimed too, and the Account tab then asks for one first, so the account
 * is never stuck (spec 0035, Sign up on mobile). `claimed` tells sign up
 * whether a visibility choice can follow (spec 0043, AC-2).
 */
async function claimName(
  username: string,
): Promise<{ claimed: boolean; notice: string | null }> {
  try {
    await putUsername(username);
    return { claimed: true, notice: null };
  } catch (caught) {
    return {
      claimed: false,
      notice:
        caught instanceof ApiError && caught.code === "conflict"
          ? ACCOUNT_NOTICE.usernameTaken
          : null,
    };
  }
}

/**
 * Saves the visibility picked in the form, once, with no retry (spec 0043,
 * AC-2). A refusal and a network failure are alike: false, and the account
 * stays private and unchosen until Account or the sheet saves a choice.
 */
async function saveVisibility(visibility: V1Visibility): Promise<boolean> {
  try {
    await putVisibility(visibility);
    return true;
  } catch {
    return false;
  }
}
