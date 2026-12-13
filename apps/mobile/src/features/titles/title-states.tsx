import { V1_ERROR_MESSAGES } from "@bestats/core/api/v1/errors";
import { RETRY_ACTION_LABEL } from "@bestats/core/tracking/messages";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { LoadingState, StatePanel } from "@/ui/centered-state";
import { screenLayout } from "@/ui/theme/stack-options";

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
 * A movie, show or game page's read: a bad id, loading (the page's
 * `skeleton`, `TitleSkeleton` in its shape) and a failed read, then the
 * loaded page. Title pages get no background from the stack's
 * layout (`tabScreenLayout`), so every state here draws it and a pushed
 * screen is never see through (AGENTS.md section 3, every state). The loaded
 * page stays unwrapped: its `TitleScroll` must be the screen's first view and
 * draws the background itself, with its artwork
 * (prompts/ambient-background.md, decision 7).
 */
export function TitleRead<T>({
  valid,
  read,
  loadingLabel,
  skeleton,
  children,
}: {
  valid: boolean;
  read: UseQueryResult<T>;
  loadingLabel: string;
  /** The page's own loading shape; a generic page without one. */
  skeleton?: ReactNode;
  children: (detail: T) => ReactNode;
}) {
  if (!valid) {
    return screenLayout({
      children: <StatePanel tone="error" title={V1_ERROR_MESSAGES.not_found} />,
    });
  }
  if (read.isPending) {
    return screenLayout({
      children: <LoadingState label={loadingLabel}>{skeleton}</LoadingState>,
    });
  }
  if (read.isError) {
    return screenLayout({
      children: (
        <TitleReadError error={read.error} retry={() => read.refetch()} />
      ),
    });
  }
  return children(read.data);
}
