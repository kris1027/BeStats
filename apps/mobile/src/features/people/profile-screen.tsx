import type { V1PersonProfile } from "@bestats/core/api/v1/people";
import { usernameSchema } from "@bestats/core/auth/username";
import {
  PEOPLE_SEARCH_COPY,
  PROFILE_PAGE_COPY,
  personBadge,
  personSummary,
} from "@bestats/core/people/profile-page";
import {
  RETRY_ACTION_LABEL,
  SIGN_IN_ACTION_LABEL,
} from "@bestats/core/tracking/messages";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useProfileSummary } from "@/features/account/account";
import {
  hasLoadedLibrary,
  isLookupLimit,
  isNotFound,
  peopleKeys,
  usePerson,
} from "@/features/people/people";
import { ProfileHeader } from "@/features/people/profile-header";
import {
  FIRST_LIBRARY_PLACE,
  ProfileLibrary,
} from "@/features/people/profile-library";
import { ProfileStatStrip } from "@/features/people/profile-stat-strip";
import { useSession } from "@/lib/session";
import { LoadingState, StatePanel } from "@/ui/centered-state";
import { GroupedSurface } from "@/ui/grouped-surface";
import { tokenColor } from "@/ui/theme/token-vars";

/** Whether this view of a profile has a library at all. */
function isOpen(profile: V1PersonProfile) {
  return profile.access === "self" || profile.access === "full";
}

/**
 * A person's profile (spec 0044, AC-5, AC-9 to AC-13, AC-15), as their owner
 * lets this viewer see it. The screen shows the view the latest lookup named
 * and never works access out itself (AGENTS.md section 11). The lookup is
 * shared with the search row that opened it, so opening costs none of the
 * hour's lookups.
 */
export function ProfileScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const { session, loading } = useSession();
  const { username } = useLocalSearchParams<{ username: string }>();
  const possible = usernameSchema.safeParse(username).success;
  const person = usePerson(username, possible && Boolean(session), {
    keep: true,
  });
  // Your own counts also come from the summary read, which costs no lookup and
  // which every tracking write refreshes (spec 0045, AC-8).
  const summary = useProfileSummary(person.data?.access === "self");
  const [place, setPlace] = useState(FIRST_LIBRARY_PLACE);
  const [rechecked, setRechecked] = useState(false);

  // Pages loaded while the profile was open are not this viewer's any more
  // once a lookup says otherwise, so they never wait in memory (AC-13).
  const known = person.data;
  const closedId =
    known && (isNotFound(person.error) || !isOpen(known)) ? known.userId : null;
  useEffect(() => {
    if (closedId) {
      client.removeQueries({ queryKey: peopleKeys.library(closedId) });
    }
  }, [closedId, client]);

  /** Drops the person's pages and looks them up afresh, from a skeleton. */
  function lookUpAgain(userId: string) {
    setRechecked(true);
    client.removeQueries({ queryKey: peopleKeys.library(userId) });
    void client.resetQueries({ queryKey: peopleKeys.profile(username) });
  }

  if (loading) return <LoadingState label={PROFILE_PAGE_COPY.loading} />;
  if (!session) {
    return (
      <Page>
        <StatePanel
          tone="signed-out"
          title={PEOPLE_SEARCH_COPY.signedOutTitle}
          description={PEOPLE_SEARCH_COPY.signedOutDescription}
          action={{
            label: SIGN_IN_ACTION_LABEL,
            onPress: () => router.push("/sign-in"),
          }}
        />
      </Page>
    );
  }
  if (!possible || isNotFound(person.error)) {
    return (
      <Page>
        <StatePanel title={PEOPLE_SEARCH_COPY.notFound} />
      </Page>
    );
  }
  // A refresh that failed takes the page down too: what it showed may no
  // longer be this viewer's to see (the plan's decision 8).
  if (person.isError || (person.isPending && person.isPaused)) {
    const limited = isLookupLimit(person.error);
    return (
      <Page>
        <StatePanel
          tone="error"
          title={
            limited
              ? PEOPLE_SEARCH_COPY.limitReached
              : PEOPLE_SEARCH_COPY.failedTitle
          }
          description={
            limited ? undefined : PEOPLE_SEARCH_COPY.failedDescription
          }
          action={{
            label: RETRY_ACTION_LABEL,
            onPress: () => void person.refetch(),
          }}
        />
      </Page>
    );
  }
  if (person.isPending) {
    return <LoadingState label={PROFILE_PAGE_COPY.loading} />;
  }

  // The newer of the two answers wins, so a pull to refresh still counts.
  const profile =
    person.data.access === "self" &&
    summary.data &&
    summary.dataUpdatedAt > person.dataUpdatedAt
      ? { ...person.data, ...summary.data }
      : person.data;
  if (profile.access === "self" || profile.access === "full") {
    return (
      <ProfileLibrary
        profile={profile}
        header={<ProfileTop profile={profile} />}
        place={place}
        onPlace={setPlace}
        rechecked={rechecked}
        onAccessLost={() => {
          // Once by itself for each time the library was really open, so two
          // answers that disagree can never loop through the hourly cap.
          if (!rechecked || hasLoadedLibrary(client, profile.userId)) {
            lookUpAgain(profile.userId);
          }
        }}
        onRecheck={() => lookUpAgain(profile.userId)}
        onRefresh={async () => {
          const next = await person.refetch();
          return next.isSuccess && isOpen(next.data);
        }}
      />
    );
  }
  const blocked = profile.access === "blocked_by_you";
  return (
    <Page onRefresh={() => person.refetch()}>
      <ProfileTop profile={profile} />
      <StatePanel
        title={blocked ? PROFILE_PAGE_COPY.blocked : PROFILE_PAGE_COPY.private}
        description={
          !blocked && profile.myFollow === "requested"
            ? PROFILE_PAGE_COPY.requestSent
            : undefined
        }
      />
    </Page>
  );
}

/**
 * The header panel, and the stat strip where the view has one, as one element
 * for a screen reader, so a profile is heard once as a sentence like
 * Account's card (spec 0045, AC-9).
 */
function ProfileTop({ profile }: { profile: V1PersonProfile }) {
  const counts =
    profile.access === "self" || profile.access === "full" ? profile : null;
  return (
    <View
      accessible
      accessibilityLabel={personSummary(profile)}
      className="gap-3 px-4 pt-3"
    >
      <GroupedSurface>
        <View className="p-4">
          <ProfileHeader
            username={profile.username}
            badge={personBadge(profile)}
            state={
              profile.access === "blocked_by_you"
                ? undefined
                : { kind: "ready", counts: profile }
            }
          />
        </View>
      </GroupedSurface>
      {counts ? (
        <ProfileStatStrip state={{ kind: "ready", counts }} surface />
      ) : null}
    </View>
  );
}

/** Every view with no list, in a scroll view the bar insets like a list. */
function Page({
  onRefresh,
  children,
}: {
  onRefresh?: () => Promise<unknown>;
  children: ReactNode;
}) {
  const [pulling, setPulling] = useState(false);
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ flexGrow: 1 }}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={pulling}
            onRefresh={async () => {
              setPulling(true);
              await onRefresh();
              setPulling(false);
            }}
            tintColor={tokenColor("color-foreground")}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}
