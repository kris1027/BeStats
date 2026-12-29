import "server-only";

import {
  FOLLOW_ERROR_TO_V1,
  V1_PEOPLE_PAGE_SIZE,
  type V1PeoplePage,
} from "@bestats/core/api/v1/people";
import {
  FOLLOW_ERROR_MESSAGES,
  type FollowError,
} from "@bestats/core/people/follow";
import { z } from "zod";

import type { BearerUser } from "@/lib/supabase/bearer";
import { readCounted } from "@/lib/tracking/library-lists";

import { trackingAnswer } from "./tracking";
import { type V1Outcome, v1Fail, v1Ok } from "./with-v1";

/**
 * The caller's own lists, each a function of spec 0042 that takes no ID. Whom
 * they blocked is one more (spec 0047).
 */
type PeopleListName =
  | "my_following"
  | "my_followers"
  | "my_follow_requests"
  | "my_sent_requests"
  | "my_blocked";

const rowSchema = z.object({ user_id: z.guid(), username: z.string() });

/**
 * One page of the caller's own lists of people (spec 0046, API surface), newest first
 * by the position the function gives in place of a time (AGENTS.md section 7).
 * Rows are parsed, since the type generator marks a function's columns never
 * null, and one that does not fit fails the page rather than being dropped; the
 * parse is also what keeps the position on the server. PostgREST can order a
 * function only by a column it returns, so there is no `select` here. A page
 * past the end is empty with the real total.
 */
export async function readFollowList(
  user: BearerUser,
  list: PeopleListName,
  page: number,
): Promise<V1Outcome> {
  const read = await readCounted({
    page,
    pageSize: V1_PEOPLE_PAGE_SIZE,
    getClient: async () => user.client,
    read: (supabase, from, to) =>
      supabase
        .rpc(list, {}, { count: "exact" })
        .order("list_position", { ascending: true })
        .range(from, to),
    count: (supabase) => supabase.rpc(list, {}, { count: "exact", head: true }),
    map: (rows) =>
      z
        .array(rowSchema)
        .parse(rows)
        .map((row) => ({ userId: row.user_id, username: row.username })),
  });
  if (read.kind === "failed") return v1Fail("internal");
  const body: V1PeoplePage = {
    page,
    pageSize: V1_PEOPLE_PAGE_SIZE,
    people: read.rows,
    total: read.total,
    nextPage: page * V1_PEOPLE_PAGE_SIZE < read.total ? page + 1 : null,
  };
  return v1Ok(body);
}

/** Answers a follow action with its result, or core's code and words. */
export function followAnswer(
  result: { ok: true } | { ok: false; error: FollowError },
): V1Outcome {
  return trackingAnswer(result, FOLLOW_ERROR_TO_V1, FOLLOW_ERROR_MESSAGES);
}
