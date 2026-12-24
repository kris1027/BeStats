import type { V1AccountDeleteBody } from "@bestats/core/api/v1/account";
import { v1ProfileSummarySchema } from "@bestats/core/api/v1/people";
import {
  type V1Profile,
  type V1Visibility,
  v1ProfileSchema,
  v1ProfileWriteOkSchema,
  v1PromptDismissOkSchema,
  v1VisibilityWriteOkSchema,
} from "@bestats/core/api/v1/profile";
import {
  AUTH_MESSAGES,
  AUTH_OUTCOME,
  DELETE_ACCOUNT_CONFIRM_WORD,
} from "@bestats/core/auth/messages";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { approveCachedRequests } from "@/features/people/follow-cache";
import { setOwnProfileVisibility } from "@/features/people/people";
import { ApiError, apiRequest } from "@/lib/api";
import { PRIVATE_QUERY_ROOT } from "@/lib/query-client";

/**
 * The caller's profile key. It sits under the private root, so sign out, an
 * expired session and account deletion wipe it with every other `me` query
 * (spec 0033, AC-13), and private state never outlives its session (AGENTS.md
 * section 11).
 */
export const profileKey = [PRIVATE_QUERY_ROOT, "profile"] as const;

/** The read behind `useProfile`, for a write that must ask the server afresh. */
export function fetchProfile() {
  return apiRequest("/api/v1/me/profile", v1ProfileSchema, { auth: true });
}

/**
 * `GET /api/v1/me/profile`: the username (null while unclaimed) and when it
 * may change again. Only asked while signed in; a failed read is an error the
 * screen shows with Retry, never an unclaimed name (AGENTS.md section 11).
 */
export function useProfile(
  enabled: boolean,
  options: { fresh?: boolean } = {},
) {
  return useQuery({
    queryKey: profileKey,
    queryFn: fetchProfile,
    enabled,
    // The visibility sheet's gate decides only from a server read made after
    // it mounted (spec 0043, AC-3), so it reads again even when the persisted
    // copy is still inside the stale time.
    ...(options.fresh ? { refetchOnMount: "always" as const } : {}),
  });
}

/**
 * The key of the caller's own counts (spec 0045). It sits beside `profileKey`,
 * not under it: queries match by prefix, so a username save or a visibility
 * change would otherwise recount everything. Under the private root, so sign
 * out wipes it (AGENTS.md section 11).
 */
export const profileSummaryKey = [
  PRIVATE_QUERY_ROOT,
  "profile-summary",
] as const;

/**
 * `GET /api/v1/me/profile/summary`: the six counts others see on the caller's
 * profile (spec 0045, AC-2). Asked only once a username exists, since without
 * one there is no profile to show (AC-4).
 */
export function useProfileSummary(enabled: boolean) {
  return useQuery({
    queryKey: profileSummaryKey,
    queryFn: () =>
      apiRequest("/api/v1/me/profile/summary", v1ProfileSummarySchema, {
        auth: true,
      }),
    enabled,
  });
}

/**
 * `PUT /api/v1/me/profile` with a username, the one route that claims or
 * changes it, the same command as the web (spec 0035, Mapping to actions).
 * The profile reloads after a confirmed write, so the lock line comes from the
 * server, never from a guess here (AGENTS.md section 11, no false success).
 */
export function useSaveUsername() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => putUsername(username),
    onSuccess: () => client.invalidateQueries({ queryKey: profileKey }),
  });
}

/**
 * Claims or changes the username through `/api/v1`, the only way the app
 * reaches user state (AGENTS.md section 5); shared by sign up, which has no
 * mutation hook to hang it on, and `useSaveUsername`.
 */
export function putUsername(username: string) {
  return apiRequest("/api/v1/me/profile", v1ProfileWriteOkSchema, {
    method: "PUT",
    body: { username },
    auth: true,
  });
}

/**
 * Saves a Public or Private choice from Account or the one time sheet (spec
 * 0043, AC-4, AC-8). On success the cache takes the value the server echoed,
 * then the profile reloads, and the mutation stays pending until it has, so
 * a control never falls back to the old value between the two (AGENTS.md
 * section 11, only what the server confirmed). Your own profile page takes it
 * too (spec 0044, AC-5). Going public approves everyone who waited, so the
 * follow lists and the counts reload as well (spec 0046, AC-16).
 */
export function useSetVisibility() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (visibility: V1Visibility) => putVisibility(visibility),
    onSuccess: async (result) => {
      client.setQueryData<V1Profile>(profileKey, (old) =>
        old
          ? { ...old, visibility: result.visibility, visibilityChosen: true }
          : old,
      );
      setOwnProfileVisibility(client, result.visibility);
      if (result.visibility === "public") {
        await approveCachedRequests(client);
        void client.invalidateQueries({ queryKey: profileSummaryKey });
      }
      await client.invalidateQueries({ queryKey: profileKey });
    },
  });
}

/**
 * The words for a failed visibility write, on Account and the sheet alike:
 * the server's own message (core's `AUTH_MESSAGES`, such as "Choose a
 * username first."), or core's unexpected line for anything that never reached
 * it. The UI never invents a reason (AGENTS.md section 11).
 */
export function visibilityWriteError(failure: unknown): string {
  return failure instanceof ApiError
    ? failure.message
    : AUTH_MESSAGES[AUTH_OUTCOME.unexpected];
}

/**
 * `PUT /api/v1/me/profile/visibility` (spec 0043, AC-10); shared by sign up,
 * which has no mutation hook to hang it on, and `useSetVisibility`. The user
 * is the bearer token's, never a value the app sends (AGENTS.md section 5).
 */
export function putVisibility(visibility: V1Visibility) {
  return apiRequest(
    "/api/v1/me/profile/visibility",
    v1VisibilityWriteOkSchema,
    {
      method: "PUT",
      body: { visibility },
      auth: true,
    },
  );
}

/**
 * `PUT /api/v1/me/profile/visibility-prompt` (spec 0043, AC-5, AC-11):
 * remembers the sheet's Not now for this account on every device, on the
 * caller's own row (AGENTS.md section 8).
 */
export function dismissVisibilityPrompt() {
  return apiRequest(
    "/api/v1/me/profile/visibility-prompt",
    v1PromptDismissOkSchema,
    { method: "PUT", auth: true },
  );
}

/**
 * `POST /api/v1/me/account/delete` (spec 0033, child 0036; AC-12). Resolves
 * only on the server's 204, whose empty body reads as null; any refusal
 * throws `ApiError`, so the screen never signs out on a delete that did not
 * happen (AGENTS.md section 11).
 */
export async function deleteOwnAccount(): Promise<void> {
  const body: V1AccountDeleteBody = { confirm: DELETE_ACCOUNT_CONFIRM_WORD };
  await apiRequest("/api/v1/me/account/delete", z.null(), {
    method: "POST",
    body,
    auth: true,
  });
}
