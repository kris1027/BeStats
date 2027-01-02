import { TRACKING_READ_FAILED } from "@bestats/core/tracking/messages";
import type { UseQueryResult } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react-native";
import { ApiError } from "@/lib/api";
import { outdated, UPDATE_LINE } from "@/test-utils/outdated-app";
import { Text } from "@/ui/text";

import { TrackingGate } from "./tracking-gate";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

/**
 * covers: prompts/mobile-web-parity-foundation.md at v0.0.105, AC-5 and requirement 11:
 * the tracking controls load as skeletons, not a spinner, and the wait is
 * announced once.
 */
test("pending tracking shows hidden skeletons under one loading label", async () => {
  const state = { isPending: true } as UseQueryResult<string>;
  await render(
    <TrackingGate signedIn state={state}>
      {(data) => <Text>{data}</Text>}
    </TrackingGate>,
  );
  expect(screen.getAllByRole("progressbar")).toHaveLength(1);
  expect(screen.getByLabelText("Loading your tracking")).toBeOnTheScreen();
  const skeletons = screen.getAllByTestId("skeleton", {
    includeHiddenElements: true,
  });
  expect(skeletons).toHaveLength(2);
  for (const skeleton of skeletons) expect(skeleton).not.toBeVisible();
});

// covers: spec 0048, AC-8
test.each([
  ["an app too old", outdated(), UPDATE_LINE],
  [
    "any other failure",
    new ApiError(502, "catalog_unavailable", "down"),
    TRACKING_READ_FAILED,
  ],
])("a failed read is worded for %s, with Retry", async (_, error, line) => {
  const state = {
    isPending: false,
    isError: true,
    error,
  } as unknown as UseQueryResult<string>;
  await render(
    <TrackingGate signedIn state={state}>
      {(data) => <Text>{data}</Text>}
    </TrackingGate>,
  );
  expect(screen.getByText(line)).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
});
