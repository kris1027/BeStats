import { V1_ERROR_MESSAGES } from "@bestats/core/api/v1/errors";
import { RETRY_ACTION_LABEL } from "@bestats/core/tracking/messages";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { LoadingState, StatePanel } from "@/ui/centered-state";

/**
 * A title read that failed: not found ends there, anything else offers
 * Retry, with the v1 error's own message (AGENTS.md section 11).
 */
export function TitleReadError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const notFound = error instanceof ApiError && error.code === "not_found";
  return (
    <StatePanel
      tone="error"
      title={
        error instanceof ApiError ? error.message : V1_ERROR_MESSAGES.internal
      }
      action={
        notFound ? undefined : { label: RETRY_ACTION_LABEL, onPress: retry }
      }
    />
  );
}

/**
 * A movie, show or game page's read: a bad id, loading and a failed read,
 * then the loaded page. Every state sits on
 * the stack's black screen colour, so a pushed screen is never see through
 * (AGENTS.md section 3, every state; prompts/black-page-background.md).
 */
export function TitleRead<T>({
  valid,
  read,
  loadingLabel,
  children,
}: {
  valid: boolean;
  read: UseQueryResult<T>;
  loadingLabel: string;
  children: (detail: T) => ReactNode;
}) {
  if (!valid) {
    return <StatePanel tone="error" title={V1_ERROR_MESSAGES.not_found} />;
  }
  if (read.isPending) {
    return <LoadingState label={loadingLabel} layout="title" />;
  }
  if (read.isError) {
    return <TitleReadError error={read.error} retry={() => read.refetch()} />;
  }
  return children(read.data);
}
