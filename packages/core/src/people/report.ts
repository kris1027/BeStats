import { CONTACT_EMAIL, USERNAME_REPORT_DAYS } from "../legal/operator";

/**
 * Reporting a username (spec 0047, AC-13, AC-14). The app only opens an email
 * the person sends themselves, so no word here ever says that a report was sent
 * (AGENTS.md section 11).
 */
export const REPORT_COPY = {
  action: "Report username",
  /** What to do by hand when no app can open the email. */
  noMail: (name: string) => ({
    title: `Report ${name}`,
    body: `Write to ${CONTACT_EMAIL} with the username ${name} and what is wrong with it. We look at every report within ${USERNAME_REPORT_DAYS} days.`,
    dismiss: "OK",
  }),
} as const;

/**
 * The `mailto:` address of a report. The account ID is in it because a username
 * can change once a week and a report may wait longer than that. Line breaks
 * are CRLF, as RFC 6068 asks, and every part is encoded.
 */
export function reportUsernameUrl(person: {
  userId: string;
  username: string;
}): string {
  const subject = `Report username: ${person.username}`;
  const body = [
    `Username: ${person.username}`,
    `Account ID: ${person.userId}`,
    "What is wrong with this username?",
    "",
  ].join("\r\n");
  // The address keeps its own "@", which not every mail app decodes.
  const to = CONTACT_EMAIL.split("@").map(encodeURIComponent).join("@");
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
