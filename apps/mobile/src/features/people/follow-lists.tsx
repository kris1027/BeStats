import { FOLLOW_COPY, FOLLOW_QUESTIONS } from "@bestats/core/people/follow";
import { useState } from "react";
import { PeopleList, type RowAction } from "@/features/people/people-list";
import { Segments } from "@/ui/native/segments";

/**
 * The caller's three people screens in Account (spec 0046, AC-8 to AC-13), each
 * a list with its own buttons. Only their owner can open them, and nothing here
 * says a request was declined (AGENTS.md section 7).
 */

const REQUEST_ACTIONS: readonly RowAction[] = [
  {
    action: "approve",
    label: FOLLOW_COPY.approve,
    spoken: FOLLOW_COPY.approveSpoken,
    said: FOLLOW_COPY.approvedSpoken,
  },
  {
    action: "decline",
    label: FOLLOW_COPY.decline,
    spoken: FOLLOW_COPY.declineSpoken,
    said: FOLLOW_COPY.declinedSpoken,
    question: FOLLOW_QUESTIONS.decline,
  },
];

const FOLLOWER_ACTIONS: readonly RowAction[] = [
  {
    action: "remove",
    label: FOLLOW_COPY.remove,
    spoken: FOLLOW_COPY.removeSpoken,
    said: FOLLOW_COPY.removedSpoken,
    question: FOLLOW_QUESTIONS.remove,
  },
];

const FOLLOWING_ACTIONS: readonly RowAction[] = [
  {
    action: "unfollow",
    label: FOLLOW_COPY.unfollow,
    spoken: FOLLOW_COPY.unfollowSpoken,
    said: FOLLOW_COPY.unfollowedSpoken,
    question: FOLLOW_QUESTIONS.unfollowListed,
  },
];

const REQUESTED_ACTIONS: readonly RowAction[] = [
  {
    action: "unfollow",
    label: FOLLOW_COPY.cancel,
    spoken: FOLLOW_COPY.cancelSpoken,
    said: FOLLOW_COPY.canceledSpoken,
  },
];

/** The requests waiting for the caller, to approve or decline. */
export function FollowRequestsScreen() {
  return (
    <PeopleList
      list="follow-requests"
      label={FOLLOW_COPY.requests}
      empty={FOLLOW_COPY.emptyRequests}
      actions={REQUEST_ACTIONS}
    />
  );
}

/** Who follows the caller, each with Remove. */
export function FollowersScreen() {
  return (
    <PeopleList
      list="followers"
      label={FOLLOW_COPY.followers}
      empty={FOLLOW_COPY.emptyFollowers}
      actions={FOLLOWER_ACTIONS}
    />
  );
}

/** Whom the caller follows, and whom they asked, on two segments. */
export function FollowingScreen() {
  const [segment, setSegment] = useState<"following" | "requested">(
    "following",
  );
  const header = (
    <Segments
      label={FOLLOW_COPY.segments}
      size="extraLarge"
      options={[
        { value: "following", label: FOLLOW_COPY.following },
        { value: "requested", label: FOLLOW_COPY.requested },
      ]}
      value={segment}
      onChange={setSegment}
    />
  );
  return segment === "following" ? (
    <PeopleList
      list="following"
      label={FOLLOW_COPY.following}
      empty={FOLLOW_COPY.emptyFollowing}
      actions={FOLLOWING_ACTIONS}
      header={header}
    />
  ) : (
    <PeopleList
      list="sent-requests"
      label={FOLLOW_COPY.requested}
      empty={FOLLOW_COPY.emptyRequested}
      actions={REQUESTED_ACTIONS}
      header={header}
    />
  );
}
