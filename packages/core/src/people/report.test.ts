import { expect, it } from "vitest";

import { CONTACT_EMAIL, USERNAME_REPORT_DAYS } from "../legal/operator";
import { REPORT_COPY, reportUsernameUrl } from "./report";

/** covers: spec 0047, AC-13, AC-14 */
const ID = "11111111-1111-4111-8111-111111111111";

it("writes an email to the operator that names the account", () => {
  const url = new URL(reportUsernameUrl({ userId: ID, username: "anna" }));
  expect(url.protocol).toBe("mailto:");
  expect(url.pathname).toBe(CONTACT_EMAIL);
  expect(url.searchParams.get("subject")).toBe("Report username: anna");
  expect(url.searchParams.get("body")?.split("\r\n")).toEqual([
    "Username: anna",
    `Account ID: ${ID}`,
    "What is wrong with this username?",
    "",
  ]);
});

it("lets no name add a part to the address", () => {
  const url = reportUsernameUrl({ userId: ID, username: "a&bcc=x@y.z ?#" });
  expect(url.match(/[&?#\s]/g)).toEqual(["?", "&"]);
});

it("says how to report by hand, without the ID nobody can copy", () => {
  const { title, body } = REPORT_COPY.noMail("anna");
  expect(title).toBe("Report anna");
  expect(body).toContain(CONTACT_EMAIL);
  expect(body).toContain("anna");
  expect(body).toContain(`${USERNAME_REPORT_DAYS} days`);
  expect(body).not.toContain("ID");
});
