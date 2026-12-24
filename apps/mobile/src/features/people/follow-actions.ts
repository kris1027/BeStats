import type { V1ListedPerson } from "@bestats/core/api/v1/people";
import {
  FOLLOW_COPY,
  FOLLOW_QUESTIONS,
  type FollowQuestion,
} from "@bestats/core/people/follow";
import { askFirst } from "@/features/people/ask-first";
import type { FollowAction } from "@/features/people/follow-cache";
import type { FollowWrite } from "@/features/people/follows";

/**
 * One button about a person: what it says, what it does, what it asks first,
 * and what is said aloud once it is done.
 */
export type PersonAction = {
  action: FollowAction;
  label: string;
  spoken: (name: string) => string;
  said: (name: string) => string;
  question?: (name: string) => FollowQuestion;
};

/**
 * Approve and Decline, the same on the requests list and on the profile of
 * someone who asked (spec 0046, AC-7, AC-10).
 */
export const REQUEST_ACTIONS: readonly PersonAction[] = [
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

/** Does what a button says, after its question when it has one. */
export function runPersonAction(
  { action, question, said }: PersonAction,
  person: V1ListedPerson,
  write: (write: FollowWrite) => void,
): void {
  const run = () => write({ action, person, said: said(person.username) });
  if (question) askFirst(question(person.username), run);
  else run();
}
