import "server-only";

import { todayUtc } from "@bestats/core/tv/air-status";
import { cache } from "react";

/**
 * Today in UTC, read once per request so every part of one `/api/v1`
 * response agrees on which episodes have aired (spec 0011, AC-3; AGENTS.md
 * section 9, air dates are UTC days). Request scoped by design: it is only
 * ever called outside any cache scope.
 *
 * Its own module with no session or Supabase import, so any reader can take
 * today's date without pulling in a client (spec 0038, AC-9).
 */
export const requestTodayUtc = cache((): string => todayUtc(new Date()));
