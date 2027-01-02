import { V1_ERROR_MESSAGES } from "@bestats/core/api/v1/errors";

import { ApiError } from "@/lib/api";

/** What every failing surface says once the app is too old (spec 0048, AC-8). */
export const UPDATE_LINE = V1_ERROR_MESSAGES.upgrade_required;

/**
 * The refusal an app below the minimum version gets. Its own words differ from
 * core's on purpose, so a test proves the line comes from the code.
 */
export const outdated = () =>
  new ApiError(426, "upgrade_required", "server words that must not show");

/** The same refusal as an API mock's answer. */
export const refuseOutdated = () => {
  throw outdated();
};
