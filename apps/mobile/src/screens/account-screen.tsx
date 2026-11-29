import { hasPasswordIdentity } from "@bestats/core/auth/identity";
import {
  ACCOUNT_COPY,
  ACCOUNT_NOTICE,
  ACCOUNT_NOTICES,
  AUTH_MESSAGES,
  AUTH_OUTCOME,
  CHANGE_PASSWORD_COPY,
  DELETE_ACCOUNT_COPY,
  USERNAME_UNCHANGED_MESSAGE,
  USERNAME_UPDATED_MESSAGE,
} from "@bestats/core/auth/messages";
import { changeUsernameSchema } from "@bestats/core/auth/schemas";
import {
  USERNAME_HINT,
  USERNAME_MAX_LENGTH,
} from "@bestats/core/auth/username";
import { SIGN_IN_ACTION_LABEL } from "@bestats/core/tracking/messages";
import { useRouter } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import { ScrollView } from "react-native";

import { LoadingState, StatePanel } from "@/components/centered-state";
import { AccountForm } from "@/components/native/account-form";
import type { UsernameSection } from "@/components/native/account-form-model";
import { useProfile, useSaveUsername } from "@/lib/account";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";

/** Month, day and time, as `/account` shows when the weekly lock ends. */
const LOCK_FORMAT: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

/**
 * The Account tab (spec 0035, Account screen; prompts/mobile-account-deletion.md,
 * decision 5; prompts/mobile-look-account.md, decisions 3 and 7), private
 * state shown only once the server confirms it (AGENTS.md section 11).
 * Signed in or out it is the platform's own grouped list
 * (`components/native/account-form.tsx`; prompts/mobile-native-segmented-switch.md,
 * part 2, decision 11): who you are with Sign out, the username field and
 * Save, then the rows Change password (only for an account with an email
 * password), Delete account and About. While the username is unclaimed its
 * section comes first, with the taken notice when sign up lost the name in
 * between (`notice` param, only a known key shows anything, as on the web).
 * Loading and a failed read keep the shared state panels in a scroll view
 * the large title bar lies over.
 */
export function AccountScreen({ notice }: { notice?: string }) {
  const router = useRouter();
  const { session, loading, signOut } = useSession();
  const profile = useProfile(Boolean(session));
  const username = useUsernameSection(
    profile.data?.username ?? null,
    profile.data?.usernameChangeableAt ?? null,
    !profile.data?.username && notice === ACCOUNT_NOTICE.usernameTaken
      ? ACCOUNT_NOTICES[ACCOUNT_NOTICE.usernameTaken]
      : null,
  );
  const aboutRow = {
    label: "About",
    onPress: () => router.push("/account/about"),
  };

  if (loading) {
    return (
      <AccountScroll>
        <LoadingState label="Loading" layout="account" />
      </AccountScroll>
    );
  }
  if (!session) {
    return (
      <AccountForm
        model={{
          kind: "signed-out",
          title: ACCOUNT_COPY.signedOutTitle,
          description: ACCOUNT_COPY.signedOutTrack,
          signInLabel: SIGN_IN_ACTION_LABEL,
          onSignIn: () => router.push("/sign-in"),
          createLabel: ACCOUNT_COPY.createAccount,
          onCreate: () => router.push("/sign-up"),
          rows: [aboutRow],
        }}
      />
    );
  }

  if (profile.isPending) {
    return (
      <AccountScroll>
        <LoadingState label="Loading your account" layout="account" />
      </AccountScroll>
    );
  }
  if (profile.isError) {
    return (
      <AccountScroll>
        <StatePanel
          tone="error"
          title={ACCOUNT_COPY.loadFailed}
          description={profile.error.message}
          action={{ label: "Retry", onPress: () => profile.refetch() }}
        />
      </AccountScroll>
    );
  }

  const name = profile.data.username;
  const email = session.user.email ?? null;
  return (
    <AccountForm
      model={{
        kind: "signed-in",
        name: name ?? email ?? "",
        email: name ? email : null,
        onSignOut: signOut,
        usernameFirst: !name,
        username,
        rows: [
          ...(hasPasswordIdentity(session.user.identities)
            ? [
                {
                  label: CHANGE_PASSWORD_COPY.heading,
                  onPress: () => router.push("/account/password"),
                },
              ]
            : []),
          {
            label: DELETE_ACCOUNT_COPY.heading,
            tone: "destructive" as const,
            onPress: () => router.push("/account/delete"),
          },
          aboutRow,
        ],
      }}
    />
  );
}

/**
 * The one scroll view Account's loading and failed states sit in, inset by
 * UIKit under the translucent large title bar, so nothing hides under it
 * (prompts/mobile-look-account.md, decision 7).
 */
function AccountScroll({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      className="flex-1"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="flex-grow"
    >
      {children}
    </ScrollView>
  );
}

/**
 * The username field's rules, through `PUT /api/v1/me/profile`. The weekly
 * lock shown here comes from the server's `usernameChangeableAt`; the
 * database trigger is what refuses an early change, and its 409 still shows
 * here if the two ever disagree. Success is shown only after the server
 * answers (AGENTS.md section 11).
 */
function useUsernameSection(
  username: string | null,
  changeableAt: string | null,
  notice: string | null,
): UsernameSection {
  const save = useSaveUsername();
  const [value, setValue] = useState(username ?? "");
  const [message, setMessage] = useState<{
    text: string;
    tone: "info" | "error";
  } | null>(null);
  useEffect(() => setValue(username ?? ""), [username]);

  const locked = changeableAt !== null;

  function submit() {
    setMessage(null);
    const parsed = changeUsernameSchema.safeParse({ username: value });
    if (!parsed.success) {
      setMessage({
        tone: "error",
        text:
          parsed.error.issues[0]?.message ??
          AUTH_MESSAGES[AUTH_OUTCOME.invalidInput],
      });
      return;
    }
    save.mutate(parsed.data.username, {
      onSuccess: (result) =>
        setMessage({
          tone: "info",
          text: result.changed
            ? USERNAME_UPDATED_MESSAGE
            : USERNAME_UNCHANGED_MESSAGE,
        }),
      onError: (error) =>
        setMessage({
          tone: "error",
          text:
            error instanceof ApiError
              ? error.message
              : AUTH_MESSAGES[AUTH_OUTCOME.unexpected],
        }),
    });
  }

  return {
    description: username
      ? AUTH_MESSAGES[AUTH_OUTCOME.usernameLocked]
      : ACCOUNT_COPY.chooseUsername,
    notice,
    initial: username ?? "",
    onChange: setValue,
    onSubmit: submit,
    maxLength: USERNAME_MAX_LENGTH,
    hint:
      locked && changeableAt
        ? `${ACCOUNT_COPY.usernameUnlocksOn} ${new Intl.DateTimeFormat(
            "en",
            LOCK_FORMAT,
          ).format(new Date(changeableAt))}.`
        : USERNAME_HINT,
    error: message?.tone === "error" ? message.text : null,
    info: message?.tone === "info" ? message.text : null,
    locked,
    saving: save.isPending,
    saveLabel: ACCOUNT_COPY.saveUsername,
  };
}
