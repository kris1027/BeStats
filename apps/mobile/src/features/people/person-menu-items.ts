import type { V1ListedPerson } from "@bestats/core/api/v1/people";
import { REPORT_COPY, reportUsernameUrl } from "@bestats/core/people/report";
import { Alert } from "react-native";
import {
  BLOCK_ACTION,
  runPersonAction,
} from "@/features/people/follow-actions";
import { type FollowWrite, useFollowBusy } from "@/features/people/follows";
import type { PersonMenuItem } from "@/features/people/native/person-menu-props";
import { useOpenLink } from "@/ui/open-link";

/**
 * What the "..." menu about a person holds, the same in the profile's header
 * and on a list row (spec 0047, AC-1, AC-2): Report, then Block last. Only Block
 * goes off while a write about them runs, since Report writes nothing (AC-15).
 *
 * @param write Sends the block; null for someone already blocked, whose menu
 *   holds Report alone.
 */
export function usePersonMenuItems(
  person: V1ListedPerson,
  write: ((write: FollowWrite) => void) | null,
): PersonMenuItem[] {
  const busy = useFollowBusy(person.userId);
  const openLink = useOpenLink();
  const report: PersonMenuItem = {
    id: "report",
    title: REPORT_COPY.action,
    // Never tested first: iOS answers that only for an address the app lists.
    onPress: () =>
      openLink(reportUsernameUrl(person), () => explainReport(person.username)),
  };
  if (!write) return [report];
  return [
    report,
    {
      id: "block",
      title: BLOCK_ACTION.label,
      destructive: true,
      disabled: busy,
      onPress: () => runPersonAction(BLOCK_ACTION, person, write),
    },
  ];
}

/** Gives the address when the phone has no app for the email (AC-14). */
function explainReport(username: string) {
  const { title, body, dismiss } = REPORT_COPY.noMail(username);
  Alert.alert(title, body, [{ text: dismiss }]);
}
