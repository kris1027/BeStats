import { DETAIL_PAGE_COPY } from "@bestats/core/tracking/messages";
import { render, screen, userEvent } from "@testing-library/react-native";

import { CommunityCell, PersonalCell, SizeCell, StatStrip } from "./stat-strip";

/**
 * covers: prompts/media-detail-redesign.md, decision 6 and AC-2 (the
 * community ring names its source and votes, the user's cell states)
 */
test("the community cell names its source, score and votes", async () => {
  await render(<CommunityCell source="TMDB" value={9} votes={19_300} />);
  expect(
    screen.getByLabelText("TMDB rating 9.0 out of 10, 19.3K votes"),
  ).toBeOnTheScreen();
  expect(screen.getByText("TMDB · 19.3K votes")).toBeOnTheScreen();
});

test("no community rating reads as no votes, never zero", async () => {
  await render(<CommunityCell source="IGDB" value={null} votes={null} />);
  expect(
    screen.getByLabelText(`IGDB rating: ${DETAIL_PAGE_COPY.noVotes}`),
  ).toBeOnTheScreen();
  expect(screen.queryByText("0")).toBeNull();
});

test("an unscored title invites a rating that opens the sheet", async () => {
  const onPress = jest.fn();
  await render(
    <PersonalCell
      view={{ kind: "score", value: null, name: "Heat", onPress }}
    />,
  );
  await userEvent.press(screen.getByRole("button", { name: "Rate it: Heat" }));
  expect(onPress).toHaveBeenCalled();
});

test("a held back score is a disabled control that says why", async () => {
  await render(
    <PersonalCell
      view={{ kind: "locked", reason: DETAIL_PAGE_COPY.watchToRate }}
    />,
  );
  expect(
    screen.getByRole("button", {
      name: `${DETAIL_PAGE_COPY.rateIt}: ${DETAIL_PAGE_COPY.watchToRate}`,
    }),
  ).toBeDisabled();
});

test("signed out, the cell asks to sign in", async () => {
  const onPress = jest.fn();
  await render(<PersonalCell view={{ kind: "signed_out", onPress }} />);
  await userEvent.press(
    screen.getByRole("button", { name: DETAIL_PAGE_COPY.signInToRate }),
  );
  expect(onPress).toHaveBeenCalled();
});

test("a show's calculated rating is display only, one decimal", async () => {
  await render(
    <PersonalCell view={{ kind: "calculated", value: 7, text: "7.0" }} />,
  );
  expect(
    screen.getByLabelText(`${DETAIL_PAGE_COPY.showRating}: 7.0`),
  ).toBeOnTheScreen();
  expect(screen.queryByRole("button")).toBeNull();
});

test("the strip leaves out a cell with nothing to show", async () => {
  await render(
    <StatStrip>
      <CommunityCell source="TMDB" value={8} votes={10} />
      {null}
      <SizeCell value="2h 28m" label="runtime" />
    </StatStrip>,
  );
  expect(screen.getByLabelText("2h 28m runtime")).toBeOnTheScreen();
  expect(screen.getByText("2h 28m").props.numberOfLines).toBeUndefined();
});
