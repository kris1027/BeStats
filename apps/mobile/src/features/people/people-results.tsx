import type { V1PersonProfile } from "@bestats/core/api/v1/people";
import { usernameSchema } from "@bestats/core/auth/username";
import {
  PEOPLE_SEARCH_COPY,
  personBadge,
  personRowLabel,
} from "@bestats/core/people/profile-page";
import {
  RETRY_ACTION_LABEL,
  SIGN_IN_ACTION_LABEL,
} from "@bestats/core/tracking/messages";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { isLookupLimit, isNotFound, usePerson } from "@/features/people/people";
import { ProfileBadge } from "@/features/people/profile-header";
import { useSession } from "@/lib/session";
import { LoadingState, StatePanel } from "@/ui/centered-state";
import { GroupedSurface } from "@/ui/grouped-surface";
import { ChevronRightIcon } from "@/ui/icons";
import { Skeleton } from "@/ui/skeleton";
import { Text } from "@/ui/text";
import { tokenColor } from "@/ui/theme/token-vars";

/**
 * The body of Search's People segment (spec 0044, AC-1 to AC-4, AC-15): one
 * row for the exact username typed, or the state in its place. Signed out it
 * sends no request (AGENTS.md section 11).
 *
 * @param text The search text after the pause, trimmed; null when empty.
 * @param paddingTop Room for the switch pinned over the top.
 */
export function PeopleResults({
  text,
  paddingTop,
}: {
  text: string | null;
  paddingTop: number;
}) {
  const router = useRouter();
  const { session, loading } = useSession();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1, paddingTop }}
    >
      {loading ? (
        <PersonLoading />
      ) : !session ? (
        <StatePanel
          tone="signed-out"
          title={PEOPLE_SEARCH_COPY.signedOutTitle}
          description={PEOPLE_SEARCH_COPY.signedOutDescription}
          action={{
            label: SIGN_IN_ACTION_LABEL,
            onPress: () => router.push("/sign-in"),
          }}
        />
      ) : text === null ? (
        <StatePanel
          title={PEOPLE_SEARCH_COPY.promptTitle}
          description={PEOPLE_SEARCH_COPY.promptDescription}
        />
      ) : (
        <PersonLookup text={text} />
      )}
    </ScrollView>
  );
}

/**
 * The lookup itself. Text no username can be reads not found without asking,
 * since a request would spend one of the hour's lookups on a sure miss (AC-2).
 */
function PersonLookup({ text }: { text: string }) {
  const router = useRouter();
  const possible = usernameSchema.safeParse(text).success;
  const person = usePerson(text, possible);

  if (!possible || isNotFound(person.error)) {
    return <StatePanel title={PEOPLE_SEARCH_COPY.notFound} />;
  }
  if (isLookupLimit(person.error)) {
    // No button: typing again later is the way on (AC-15).
    return <StatePanel title={PEOPLE_SEARCH_COPY.limitReached} />;
  }
  // Paused offline with nothing loaded counts as failed, or its skeleton
  // would never end.
  if (person.isError || (person.isPending && person.isPaused)) {
    return (
      <StatePanel
        tone="error"
        title={PEOPLE_SEARCH_COPY.failedTitle}
        description={PEOPLE_SEARCH_COPY.failedDescription}
        action={{
          label: RETRY_ACTION_LABEL,
          onPress: () => void person.refetch(),
        }}
      />
    );
  }
  if (person.isPending) return <PersonLoading />;
  const { data } = person;
  return (
    <PersonRow
      profile={data}
      // The server's spelling, never the typed one (spec 0044, Navigation).
      onPress={() =>
        router.push({
          pathname: "/users/[username]",
          params: { username: data.username },
        })
      }
    />
  );
}

function PersonLoading() {
  return (
    <LoadingState label={PEOPLE_SEARCH_COPY.loading}>
      <View className="px-4 pt-2">
        <Skeleton shape="line" style={{ height: 56 }} />
      </View>
    </LoadingState>
  );
}

/** One person found: the name, Public or Private, and You on your own. */
function PersonRow({
  profile,
  onPress,
}: {
  profile: V1PersonProfile;
  onPress: () => void;
}) {
  const badge = personBadge(profile);
  return (
    <View className="px-4 pt-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={personRowLabel(profile)}
        onPress={onPress}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <GroupedSurface>
          <View className="min-h-14 flex-row items-center gap-2 px-4 py-3">
            <Text className="flex-1 text-base font-semibold text-foreground">
              {profile.username}
            </Text>
            {profile.access === "self" ? (
              <ProfileBadge>{PEOPLE_SEARCH_COPY.you}</ProfileBadge>
            ) : null}
            {badge ? <ProfileBadge>{badge}</ProfileBadge> : null}
            <ChevronRightIcon
              size={18}
              color={tokenColor("color-text-secondary")}
            />
          </View>
        </GroupedSurface>
      </Pressable>
    </View>
  );
}
