import "server-only";

import { todayUtc } from "@bestats/core/tv/air-status";
import { cache } from "react";

/**
 * Today in UTC, read once per request so the header and every row agree on
 * which episodes have aired (spec 0011, AC-3). Request scoped by design: it is
 * only ever called outside any cache scope.
 *
 * Its own module, with no cookie, session or Supabase import, so `/api/v1`
 * reaches it without pulling in the cookie client (spec 0038, AC-9).
 */
export const requestTodayUtc = cache((): string => todayUtc(new Date()));
