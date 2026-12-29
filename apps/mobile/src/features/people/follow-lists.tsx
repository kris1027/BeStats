import {
  BLOCK_COPY,
  FOLLOW_COPY,
  FOLLOW_QUESTIONS,
} from "@bestats/core/people/follow";
import { useState } from "react";
import {
  type PersonAction,
  REQUEST_ACTIONS,
  UNBLOCK_ACTION,
} from "@/features/people/follow-actions";
import { PeopleList } from "@/features/people/people-list";
import { Segments } from "@/ui/native/segments";

/**
 * The caller's four people screens in Account (spec 0046, AC-8 to AC-13; spec
 * 0047, AC-11), each a list with its own buttons. Only their owner can open them, and nothing here
 * says a request was declined (AGENTS.md section 7).
 */

const FOLLOWER_ACTIONS: readonly PersonAction[] = [
  {
    action: "remove",
    label: FOLLOW_COPY.remove,
    spoken: FOLLOW_COPY.removeSpoken,
    said: FOLLOW_COPY.removedSpoken,
    question: FOLLOW_QUESTIONS.remove,
  },
];

const FOLLOWING_ACTIONS: readonly PersonAction[] = [
  {
    action: "unfollow",
    label: FOLLOW_COPY.unfollow,
    spoken: FOLLOW_COPY.unfollowSpoken,
    said: FOLLOW_COPY.unfollowedSpoken,
    question: FOLLOW_QUESTIONS.unfollowListed,
  },
];

const REQUESTED_ACTIONS: readonly PersonAction[] = [
  {
    action: "unfollow",
    label: FOLLOW_COPY.cancel,
    spoken: FOLLOW_COPY.cancelSpoken,
    said: FOLLOW_COPY.canceledSpoken,
  },
];

const BLOCKED_ACTIONS: readonly PersonAction[] = [UNBLOCK_ACTION];

/** The requests waiting for the caller, to approve or decline. */
export function FollowRequestsScreen() {
  return (
    <PeopleList
      list="follow-requests"
      label={FOLLOW_COPY.requests}
      empty={FOLLOW_COPY.emptyRequests}
      actions={REQUEST_ACTIONS}
      menu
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
      menu
    />
  );
}

/** Whom the caller blocked, each with Unblock (spec 0047, AC-8, AC-11). */
export function BlockedScreen() {
  return (
    <PeopleList
      list="blocked"
      label={BLOCK_COPY.blocked}
      empty={BLOCK_COPY.empty}
      actions={BLOCKED_ACTIONS}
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
