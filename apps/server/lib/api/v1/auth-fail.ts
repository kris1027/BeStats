import "server-only";

import type { V1ErrorCode } from "@bestats/core/api/v1/errors";
import { AUTH_MESSAGES, type AuthOutcome } from "@bestats/core/auth/messages";

import { type V1Failure, v1Fail } from "./with-v1";

/**
 * Answers a refused profile write (username, visibility or the prompt's Not
 * now) with its HTTP code, the outcome as `reason` and core's English message,
 * so the three `/api/v1/me/profile` routes refuse the same way and the app
 * shows the server's words, never a false success (AGENTS.md section 11).
 *
 * @param map The route's outcome to error code table, such as
 *   `PROFILE_ERROR_TO_V1` or `VISIBILITY_ERROR_TO_V1`.
 * @param outcome The refusal the command returned.
 */
export function v1AuthFail<T extends AuthOutcome>(
  map: Record<T, V1ErrorCode>,
  outcome: T,
): V1Failure {
  return v1Fail(map[outcome], {
    reason: outcome,
    message: AUTH_MESSAGES[outcome],
  });
}
