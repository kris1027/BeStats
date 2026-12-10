import type { ErrorBoundaryProps } from "expo-router";
import { ScrollView } from "react-native";
import { StatePanel } from "@/ui/centered-state";

/** The panel's title when a screen fails to render. */
export const ROUTE_ERROR_TITLE = "Something went wrong";

/** The line under it: fixed words, never the thrown error's message. */
export const ROUTE_ERROR_DESCRIPTION =
  "This screen couldn't be shown. Try again.";

/** The same Retry label every failed read offers. */
export const ROUTE_ERROR_RETRY_LABEL = "Retry";

/**
 * Every screen's error boundary (scope M10, prompts/route-error-boundaries.md):
 * the root layout sets it as `unstable_settings.screenErrorBoundary`, so each
 * screen in every route group gets one inside its navigator, and a render
 * crash replaces only that screen while the header, tab bar and other tabs
 * keep working. It draws the app's own error `StatePanel` with Retry, which
 * renders the screen again. It never shows `error.message`: a thrown error
 * can carry server text, IDs or an email, and no private data may reach the
 * screen (AGENTS.md section 11). The scroll view keeps it below a large
 * title, as every state on such a screen must be (apps/mobile/AGENTS.md,
 * Styling). The setting is `unstable_` in Expo Router 58; if it goes, each
 * leaf route exports this as `ErrorBoundary` instead.
 */
export function RouteErrorState({ retry }: ErrorBoundaryProps) {
  return (
    <ScrollView
      className="flex-1"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="flex-grow"
    >
      <StatePanel
        tone="error"
        title={ROUTE_ERROR_TITLE}
        description={ROUTE_ERROR_DESCRIPTION}
        action={{ label: ROUTE_ERROR_RETRY_LABEL, onPress: () => retry() }}
      />
    </ScrollView>
  );
}
