import { DETAIL_PAGE_COPY } from "@bestats/core/tracking/messages";
import type { UseQueryResult } from "@tanstack/react-query";
import { render, screen, userEvent } from "@testing-library/react-native";

import { Text } from "@/ui/text";

import { clearRatingLabel, scoreLabel } from "./native/score-sheet-props";
import {
  lockedCell,
  ReleaseNote,
  TitleScoreSheet,
  TrackingBlock,
} from "./tracking-block";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  ...jest.requireActual("expo-router"),
  useRouter: () => ({ push: mockPush }),
}));

afterEach(() => mockPush.mockReset());

type State = { rating: number | null };

const query = (over: Partial<UseQueryResult<State>>) =>
  ({
    isPending: false,
    isError: false,
    data: { rating: 7 },
    ...over,
  }) as UseQueryResult<State>;

function Block({
  signedIn,
  state,
}: {
  signedIn: boolean;
  state: UseQueryResult<State>;
}) {
  return (
    <TrackingBlock
      signedIn={signedIn}
      state={state}
      community={<Text>community</Text>}
      size={<Text>size</Text>}
      personal={(data) => ({
        kind: "score",
        value: data.rating,
        name: "Heat",
        onPress: () => {},
      })}
      controls={() => <Text>controls</Text>}
    />
  );
}

/**
 * covers: prompts/media-detail-redesign.md, decisions 6 and 7 and AC-7 (the
 * strip keeps its catalog cells in every state; the personal cell and the
 * buttons follow the session and the state read, never a guess)
 */
test("signed out, the cell and the gate both ask to sign in", async () => {
  await render(<Block signedIn={false} state={query({})} />);
  expect(screen.getByText("community")).toBeOnTheScreen();
  expect(screen.getByText("size")).toBeOnTheScreen();
  await userEvent.press(
    screen.getByRole("button", { name: DETAIL_PAGE_COPY.signInToRate }),
  );
  expect(mockPush).toHaveBeenCalledWith("/sign-in");
  expect(screen.queryByText("controls")).toBeNull();
});

test("while the state loads, the cell and the buttons are placeholders", async () => {
  await render(<Block signedIn state={query({ isPending: true })} />);
  expect(screen.getByLabelText("Loading your rating")).toBeOnTheScreen();
  expect(screen.getByLabelText("Loading your tracking")).toBeOnTheScreen();
});

test("a failed read drops the cell rather than guessing it", async () => {
  await render(
    <Block
      signedIn
      state={query({ isError: true, data: undefined, refetch: jest.fn() })}
    />,
  );
  expect(screen.queryByRole("button", { name: /Your score/ })).toBeNull();
  expect(screen.getByText("community")).toBeOnTheScreen();
});

test("a loaded state draws the user's cell and the buttons", async () => {
  await render(<Block signedIn state={query({})} />);
  expect(
    screen.getByRole("button", {
      name: "Your score for Heat: 7 out of 10. Change it",
    }),
  ).toBeOnTheScreen();
  expect(screen.getByText("controls")).toBeOnTheScreen();
});

test("a held back score names the missing step, or the release gate", () => {
  expect(lockedCell(true, DETAIL_PAGE_COPY.watchToRate)).toEqual({
    kind: "locked",
    reason: DETAIL_PAGE_COPY.watchToRate,
  });
  expect(lockedCell(false, DETAIL_PAGE_COPY.playToRate)).toEqual({
    kind: "locked",
    reason: DETAIL_PAGE_COPY.notReleased,
  });
});

test("the release note shows only when there is one", async () => {
  await render(<ReleaseNote note="Out on Mar 4, 2027" />);
  expect(screen.getByText("Out on Mar 4, 2027")).toBeOnTheScreen();
  await render(<ReleaseNote note={null} />);
  expect(screen.queryByText("Out on Mar 4, 2027")).toBeNull();
});

test("the score sheet closes before it sends a pick or a clear", async () => {
  const calls: string[] = [];
  await render(
    <TitleScoreSheet
      visible
      title="Heat"
      rating={7}
      note={null}
      onClose={() => calls.push("close")}
      onRate={(value) => calls.push(`rate ${value}`)}
    />,
  );
  await userEvent.press(
    screen.getByRole("button", { name: scoreLabel("Heat", 8) }),
  );
  await userEvent.press(
    screen.getByRole("button", { name: clearRatingLabel("Heat") }),
  );
  expect(calls).toEqual(["close", "rate 8", "close", "rate null"]);
});
