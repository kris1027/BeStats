import { fireEvent, render, screen } from "@testing-library/react-native";
import { useSharedValue } from "react-native-reanimated";

import { tokenColorAlpha } from "@/ui/theme/token-vars";

import {
  SectionBar,
  type SectionEntry,
  type TitleScrollApi,
  TitleScrollContext,
} from "./section-nav";

/**
 * covers: prompts/media-detail-redesign.md, decision 9 and AC-3 (a tab list
 * of only the sections with content, the lit tab selected, a tap scrolls to
 * its section, a visible focus for a hardware keyboard)
 */
const SECTIONS: SectionEntry[] = [
  { id: "overview", label: "Overview", y: 600 },
  { id: "cast", label: "Cast", y: 1200 },
  { id: "details", label: "Details", y: 1800 },
];

function Bar({
  sections,
  active,
  scrollToSection,
}: {
  sections: SectionEntry[];
  active: string | null;
  scrollToSection: (id: string) => void;
}) {
  const api: TitleScrollApi = {
    heroHeight: 400,
    scrollY: useSharedValue(0),
    headerHeight: 100,
    sections,
    active,
    place: () => {},
    remove: () => {},
    scrollToSection,
    barY: useSharedValue(0),
    barHeight: useSharedValue(0),
  };
  return (
    <TitleScrollContext value={api}>
      <SectionBar />
    </TitleScrollContext>
  );
}

test("the bar lists each section as a tab, the lit one selected", async () => {
  await render(
    <Bar sections={SECTIONS} active="cast" scrollToSection={() => {}} />,
  );
  expect(screen.getByTestId("section-bar")).toBeOnTheScreen();
  expect(screen.getAllByRole("tab")).toHaveLength(3);
  expect(
    screen.getByRole("tab", { name: "Cast", selected: true }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("tab", { name: "Overview", selected: false }),
  ).toBeOnTheScreen();
});

test("tapping a tab scrolls to its section", async () => {
  const scrollToSection = jest.fn();
  await render(
    <Bar sections={SECTIONS} active={null} scrollToSection={scrollToSection} />,
  );
  await fireEvent.press(screen.getByRole("tab", { name: "Details" }));
  expect(scrollToSection).toHaveBeenCalledWith("details");
});

test("a page with fewer than two sections has no bar", async () => {
  await render(
    <Bar
      sections={SECTIONS.slice(0, 1)}
      active={null}
      scrollToSection={() => {}}
    />,
  );
  expect(screen.queryByTestId("section-bar")).toBeNull();
});

test("the focused tab draws the ring token's outline, and loses it on blur", async () => {
  await render(
    <Bar sections={SECTIONS} active={null} scrollToSection={() => {}} />,
  );
  const ring = () =>
    screen.getByTestId("section-tab-focus-cast").props.style.borderColor;
  expect(ring()).toEqual(tokenColorAlpha("color-ring", 0));
  await fireEvent(screen.getByRole("tab", { name: "Cast" }), "focus");
  expect(ring()).toEqual(tokenColorAlpha("color-ring", 1));
  await fireEvent(screen.getByRole("tab", { name: "Cast" }), "blur");
  expect(ring()).toEqual(tokenColorAlpha("color-ring", 0));
});
