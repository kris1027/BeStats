import type { V1Visibility } from "@bestats/core/api/v1/profile";
import {
  VISIBILITY_COPY,
  VISIBILITY_OPTIONS,
} from "@bestats/core/auth/messages";
import {
  PRIVACY_LABEL,
  PRIVACY_PATH,
  TERMS_LABEL,
  TERMS_PATH,
} from "@bestats/core/legal/operator";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { BackHandler, Pressable, ScrollView, View } from "react-native";
import {
  useSetVisibility,
  visibilityWriteError,
} from "@/features/account/account";
import { setSheetSettled } from "@/features/account/visibility-gate-signals";
import { getPublicEnv } from "@/lib/env";
import { useSession } from "@/lib/session";
import { useAnnounceRefusal } from "@/ui/form-alert";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { PlatformButton } from "@/ui/native/platform-button";
import { useOpenLink } from "@/ui/open-link";
import { Text } from "@/ui/text";

/**
 * The one time visibility sheet for an account made before profiles existed
 * (spec 0043, AC-4, AC-5), opened by `VisibilitySheetGate`. It says what
 * Public and Private show, that the Privacy Policy and Terms changed (both
 * open in the browser, as on About), and offers the two choices as equal
 * buttons, so neither is nudged (rationale.md, Art. 25 assessment), with Not
 * now as plain text.
 *
 * A choice closes the sheet only once the server confirmed it and the profile
 * reloaded; while it saves every action, the swipe and Android back are held.
 * Every other way out (Not now, a swipe, back) is saved as a dismissal by
 * `VisibilitySheetGate`, which sees the route leave the sheet; a confirmed
 * choice marks the sheet settled first, so it never counts as one. Signing
 * out, including the 401 path in `apiRequest`, closes the sheet with no
 * dismissal (AGENTS.md section 11, never a false success).
 */
export function VisibilityChoiceScreen() {
  const router = useRouter();
  const openLink = useOpenLink();
  const { session } = useSession();
  const save = useSetVisibility();
  const [error, setError] = useState<string | null>(null);
  useAnnounceRefusal(error);

  useEffect(() => {
    if (!save.isPending) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, [save.isPending]);

  const signedIn = Boolean(session);
  useEffect(() => {
    if (!signedIn && router.canGoBack()) router.back();
  }, [signedIn, router]);

  function choose(visibility: V1Visibility) {
    if (save.isPending) return;
    setError(null);
    save.mutate(visibility, {
      onSuccess: () => {
        setSheetSettled(true);
        if (router.canGoBack()) router.back();
      },
      onError: (failure) => setError(visibilityWriteError(failure)),
    });
  }

  const legal = (path: string) => () =>
    openLink(() => `${getPublicEnv().EXPO_PUBLIC_API_BASE_URL}${path}`);
  const busy = save.isPending;

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-5 pb-10 pt-7"
      >
        <Text
          accessibilityRole="header"
          className="text-2xl font-bold text-foreground"
        >
          {VISIBILITY_COPY.sheetTitle}
        </Text>
        <Text className="text-base text-foreground">
          {VISIBILITY_COPY.sheetBody}
        </Text>
        <View className="gap-2">
          {VISIBILITY_OPTIONS.map((option) => (
            <Text key={option.value} className="text-sm text-text-secondary">
              <Text className="font-semibold text-foreground">
                {`${option.label}. `}
              </Text>
              {option.hint}
            </Text>
          ))}
          <Text className="text-sm text-text-secondary">
            {VISIBILITY_COPY.never}
          </Text>
        </View>
        <View className="gap-1">
          <Text className="text-sm text-text-secondary">
            {VISIBILITY_COPY.policyLine}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <PlatformButton
              variant="link"
              label={PRIVACY_LABEL}
              accessibilityLabel={`${PRIVACY_LABEL}, ${NATIVE_COPY.opensInBrowser}`}
              onPress={legal(PRIVACY_PATH)}
            />
            <PlatformButton
              variant="link"
              label={TERMS_LABEL}
              accessibilityLabel={`${TERMS_LABEL}, ${NATIVE_COPY.opensInBrowser}`}
              onPress={legal(TERMS_PATH)}
            />
          </View>
        </View>
        <View className="gap-3">
          {VISIBILITY_OPTIONS.map((option) => {
            const saving = busy && save.variables === option.value;
            return (
              <PlatformButton
                key={option.value}
                fill
                label={saving ? VISIBILITY_COPY.saving : option.choose}
                busy={saving}
                disabled={busy}
                onPress={() => choose(option.value)}
              />
            );
          })}
          {error ? (
            <Text className="text-sm text-destructive">{error}</Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={() => router.back()}
            className="min-h-11 items-center justify-center"
          >
            <Text className="text-base font-semibold text-text-secondary">
              {VISIBILITY_COPY.notNow}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </>
  );
}
