import type { V1Show } from "@bestats/core/api/v1/show";
import type { V1ShowTitleState } from "@bestats/core/api/v1/titles";
import { formatAirDate } from "@bestats/core/format";
import {
  DETAIL_PAGE_COPY,
  SHOW_PROGRESS_MESSAGES,
} from "@bestats/core/tracking/messages";
import { render, screen } from "@testing-library/react-native";

import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";

import { UpNextCard } from "./up-next-card";

const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));

const SHOW = {
  id: 1399,
  name: "Game of Thrones",
  seasons: [],
} as unknown as V1Show;

const STATE: V1ShowTitleState = {
  tracked: true,
  progress: { kind: "counted", watched: 18, total: 62, next: null },
  seasonRatings: [],
  showRating: null,
  place: { page: "watched", label: "finished" },
  seasonProgress: [],
};

let client = testQueryClient();
beforeEach(() => {
  client = testQueryClient();
});
// A cached query keeps its garbage collection timer, which holds Jest open.
afterEach(() => client.clear());

async function renderCard(state: Partial<V1ShowTitleState>) {
  await render(<UpNextCard show={SHOW} state={{ ...STATE, ...state }} />, {
    wrapper: titleWrapper(client),
  });
}

/**
 * covers: prompts/media-detail-redesign.md, decision 8 and AC-4 (the card
 * follows the server's `place` for each page; the ✓ write and its Undo are
 * covered in show-tracking.test.tsx)
 */
test("Up next names the placed episode with its progress and a ✓", async () => {
  await renderCard({
    place: { page: "watchlist", next: { season: 2, episode: 5 } },
  });
  expect(screen.getByText(DETAIL_PAGE_COPY.upNext)).toBeOnTheScreen();
  expect(screen.getByText("S02E05")).toBeOnTheScreen();
  expect(
    screen.getByText(DETAIL_PAGE_COPY.episodesOf(18, 62)),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", {
      name: DETAIL_PAGE_COPY.markNextLabel("S02E05", "Game of Thrones"),
    }),
  ).toBeOnTheScreen();
});

test("Upcoming names the air date as a UTC day, with no ✓", async () => {
  await renderCard({
    place: {
      page: "upcoming",
      airDate: "2027-03-04",
      next: { season: 5, episode: 1 },
    },
  });
  expect(screen.getByText(DETAIL_PAGE_COPY.upcoming)).toBeOnTheScreen();
  expect(
    screen.getByText(`S05E01 · ${formatAirDate("2027-03-04")}`),
  ).toBeOnTheScreen();
  expect(screen.queryByRole("button")).toBeNull();
});

test("an upcoming episode with no date reads Date TBA", async () => {
  await renderCard({ place: { page: "upcoming", airDate: null, next: null } });
  expect(screen.getByText(DETAIL_PAGE_COPY.dateTba)).toBeOnTheScreen();
});

test("a watched show says Finished or Caught up", async () => {
  await renderCard({ place: { page: "watched", label: "finished" } });
  expect(screen.getByText(DETAIL_PAGE_COPY.finished)).toBeOnTheScreen();
  expect(screen.queryByRole("button")).toBeNull();
});

test("no aired episode shows the empty text, never a division", async () => {
  await renderCard({ progress: { kind: "none_aired" } });
  expect(screen.getByText(SHOW_PROGRESS_MESSAGES.noneAired)).toBeOnTheScreen();
});

test("progress the server couldn't count says so without a number", async () => {
  await renderCard({ progress: null });
  expect(
    screen.getByText(SHOW_PROGRESS_MESSAGES.unavailable),
  ).toBeOnTheScreen();
});

test("an untracked or unplaced show has no card", async () => {
  await renderCard({ tracked: false });
  expect(screen.queryByText(DETAIL_PAGE_COPY.finished)).toBeNull();
  await renderCard({ place: null });
  expect(screen.queryByText(DETAIL_PAGE_COPY.upNext)).toBeNull();
});
