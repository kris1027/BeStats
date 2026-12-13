import { render, screen } from "@testing-library/react-native";

import { type TitleScrollApi, TitleScrollContext } from "./section-nav";
import { TitleHero } from "./title-hero";

/**
 * covers: prompts/media-detail-redesign.md, decision 5 (the title as a
 * header, the meta line without missing parts, the chips spoken once with
 * the age rating's country, and the block over the artwork's lower part)
 */
const AGE = { rating: "PG-13", regionName: "United States" };

test("the title is a header, and missing meta parts drop out", async () => {
  await render(
    <TitleHero
      title="Inception"
      meta={["Jul 16, 2010", null, "2h 28m"]}
      chips={[]}
    />,
  );
  expect(screen.getByRole("header", { name: "Inception" })).toBeOnTheScreen();
  expect(screen.getByText("Jul 16, 2010 · 2h 28m")).toBeOnTheScreen();
});

test("the chips read as one label, the age rating naming its country", async () => {
  await render(
    <TitleHero
      title="Inception"
      meta={[]}
      chips={["Action", "Science Fiction"]}
      ageRating={AGE}
    />,
  );
  expect(
    screen.getByLabelText(/PG-13, Action, Science Fiction$/),
  ).toBeOnTheScreen();
  expect(screen.getByText("PG-13")).toBeOnTheScreen();
});

test("no meta and no chips draws only the title", async () => {
  await render(<TitleHero title="Untitled" meta={[null]} chips={[]} />);
  expect(screen.getByText("Untitled")).toBeOnTheScreen();
  expect(screen.queryByText(/·/)).toBeNull();
});

test("over artwork the block reaches up into the artwork's lower part", async () => {
  const api = { heroHeight: 400 } as TitleScrollApi;
  await render(
    <TitleScrollContext value={api}>
      <TitleHero title="Inception" meta={[]} chips={[]} />
    </TitleScrollContext>,
  );
  const style = screen.getByTestId("title-hero").props.style;
  expect(style.marginTop).toBeLessThan(0);
  expect(style.minHeight).toBe(-style.marginTop);
});

test("with no artwork it is a plain block on the page", async () => {
  await render(<TitleHero title="Inception" meta={[]} chips={[]} />);
  expect(screen.getByTestId("title-hero").props.style).toEqual({
    paddingTop: 16,
  });
});
