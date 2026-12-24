import { type V1Library, v1LibrarySchema } from "@bestats/core/api/v1/library";
import {
  type V1ProfileLibrary,
  v1PersonProfileSchema,
  v1ProfileLibrarySchema,
} from "@bestats/core/api/v1/people";
import { libraryPages, libraryPath } from "@bestats/core/catalog/library-list";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { ctx, req, VERSION } from "./test-kit";

/**
 * covers: spec 0044, AC-2, AC-6, AC-7, AC-9 to AC-11, AC-13, AC-14, AC-17;
 * AGENTS.md section 11 (one user cannot read another's data)
 *
 * The real routes, functions and policies against the local Supabase stack, as
 * three throwaway people; only the catalog is replaced. A mocked database could
 * not show that a profile's pages hold what the owner's own Library holds: the
 * two read different things (tables and times, functions and positions).
 *
 * Opt in through `pnpm api:local`. The accounts are deleted at the end, so the
 * pgTAP suite still finds a clean seed.
 */
const DAY = 86_400_000;
const day = (offset: number) =>
  new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);

/**
 * A catalog title of any ID, spread by it over every page: some released, some
 * dated ahead, some undated, one gone (ends in 7) and one unreadable (in 9).
 */
const gone = (id: number) => id % 10 === 7;
const broken = (id: number) => id % 10 === 9;
const released = (id: number) =>
  id % 3 === 0 ? day(-100) : id % 3 === 1 ? day((id % 4) + 5) : null;
const movie = (id: number) => ({
  id,
  title: `Movie ${id}`,
  posterUrl: null,
  tmdbRating: 6,
  releaseDate: released(id),
});
const show = (id: number) => ({
  id,
  name: `Show ${id}`,
  posterUrl: null,
  tmdbRating: 6,
  status: "Returning Series",
  seasons: [
    { seasonNumber: 1, episodeCount: 3, airDate: day(-400) },
    { seasonNumber: 2, episodeCount: 3, airDate: day(-100) },
  ],
  lastEpisodeToAir: { seasonNumber: 2, episodeNumber: 2, airDate: day(-10) },
  nextEpisodeToAir:
    id % 2 === 0
      ? { seasonNumber: 2, episodeNumber: 3, airDate: day(3) }
      : null,
});
const game = (id: number) => ({
  id,
  name: `Game ${id}`,
  coverUrl: null,
  communityRating: 80,
  releaseDate: released(id),
});
const settled =
  <T>(make: (id: number) => T) =>
  async (ids: readonly number[]) => ({
    found: new Map(
      ids
        .filter((id) => !gone(id) && !broken(id))
        .map((id) => [id, make(id)] as const),
    ),
    missingIds: ids.filter(gone),
    failedIds: ids.filter(broken),
  });
const batch =
  <T>(make: (id: number) => T) =>
  async (ids: readonly number[]) => ({
    found: ids.filter((id) => !gone(id)).map(make),
    missingIds: ids.filter(gone),
  });

vi.mock("@/lib/tmdb", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getMovieSummaries: (ids: number[]) => batch(movie)(ids),
  getMoviesSettled: (ids: number[]) => settled(movie)(ids),
  getTvShowsSettled: (ids: number[]) => settled(show)(ids),
  getShowEpisodesSettled: async (ids: number[]) => ({
    found: new Map(),
    missingIds: [],
    failedIds: ids,
  }),
}));
vi.mock("@/lib/igdb", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getGamesByIds: (ids: number[]) => batch(game)(ids),
}));

const ownLibrary = await import("./me/library/route");
const lookup = await import("./profiles/[profile]/route");
const library = await import("./profiles/[profile]/library/route");
const accountDelete = await import("./me/account/delete/route");

const API_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

type Person = Awaited<ReturnType<typeof signUp>>;
let owner: Person;
let viewer: Person;
let blocked: Person;

/** A new account with a username, public unless `unchosen`. */
async function signUp(name: string) {
  const client = createClient(API_URL, KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const username = `${name}_${Date.now() % 1_000_000_000}`;
  const { data } = await client.auth.signUp({
    email: `${username}@example.test`,
    password: "a-throwaway-Passw0rd-for-tests",
  });
  if (!data.session || !data.user) throw new Error("sign up gave no session");
  const person = {
    id: data.user.id,
    username,
    token: data.session.access_token,
    client,
  };
  await must(client.from("profiles").insert({ user_id: person.id, username }));
  return person;
}

async function must<T>(query: PromiseLike<{ data: T; error: unknown }>) {
  const { data, error } = await query;
  if (error) throw new Error(`write failed: ${JSON.stringify(error)}`);
  return data;
}

const choose = (person: Person, visibility: "public" | "private") =>
  must(
    person.client.rpc("set_profile_visibility", { p_visibility: visibility }),
  );

const headers = (person: Person) => ({
  ...VERSION,
  Authorization: `Bearer ${person.token}`,
});

const find = (person: Person, name: string) =>
  lookup.GET(
    req(`/api/v1/profiles/${name}`, headers(person)),
    ctx({ profile: name }),
  );

async function accessOf(person: Person, name: string) {
  const response = await find(person, name);
  if (response.status !== 200) return response.status;
  return v1PersonProfileSchema.parse(await response.json()).access;
}

const read = (person: Person, id: string, query: string) =>
  library.GET(
    req(`/api/v1/profiles/${id}/library?${query}`, headers(person)),
    ctx({ profile: id }),
  );

const FIRST = "type=movie&path=/watched&page=1";
const stamp = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();

beforeAll(async () => {
  [owner, viewer, blocked] = await Promise.all([
    signUp("owner"),
    signUp("viewer"),
    signUp("blocked"),
  ]);
  const user_id = owner.id;
  await Promise.all([
    // Past the 500 title ceiling, so `capped` is compared too.
    must(
      owner.client.from("user_movie_state").insert(
        Array.from({ length: 510 }, (_, i) => ({
          user_id,
          movie_id: i + 1,
          in_watchlist: true,
        })),
      ),
    ),
    must(
      owner.client.from("user_movie_state").insert(
        // Two share each instant, so the ID has to break ties the same way.
        Array.from({ length: 55 }, (_, i) => ({
          user_id,
          movie_id: 1001 + i,
          in_watchlist: false,
          watched_at: stamp(Math.floor(i / 2)),
          rating: i % 4 === 0 ? null : (i % 10) + 1,
        })),
      ),
    ),
    must(
      owner.client
        .from("user_show_state")
        .insert(
          Array.from({ length: 60 }, (_, i) => ({ user_id, show_id: i + 1 })),
        ),
    ),
    ...(["want_to_play", "playing", "finished"] as const).map((status, s) =>
      must(
        owner.client.from("user_game_state").insert(
          Array.from({ length: 30 }, (_, i) => ({
            user_id,
            game_id: s * 100 + i + 1,
            status,
            rating: status === "want_to_play" || i % 3 === 0 ? null : 7,
          })),
        ),
      ),
    ),
  ]);
  // Shows at every stage: untouched, part way, rated only, a special only, and
  // up to date, with gaps behind the furthest episode.
  const episodes = Array.from({ length: 60 }, (_, i) => i + 1).flatMap((id) => {
    const at = (
      season: number,
      episode: number,
      watched: boolean,
      rating: number | null,
    ) => ({
      user_id,
      show_id: id,
      episode_id: id * 100 + season * 10 + episode,
      season_number: season,
      episode_number: episode,
      watched_at: watched ? stamp(id * 7) : null,
      rating,
    });
    switch (id % 5) {
      case 0:
        return [];
      case 1:
        return [at(1, 2, true, 8), at(1, 1, false, 5)];
      case 2:
        return [at(1, 1, false, 9), at(0, 1, true, 2)];
      default:
        return [
          at(1, 1, true, 10),
          at(1, 3, true, 7),
          at(2, 2, true, id % 2 ? 6 : null),
          at(2, 1, false, 9),
        ];
    }
  });
  await must(owner.client.from("user_episode_state").insert(episodes));
  await choose(owner, "public");
  await choose(viewer, "private");
}, 30_000);

afterAll(async () => {
  for (const person of [owner, viewer, blocked]) {
    if (!person) continue;
    const response = await accountDelete.POST(
      req("/api/v1/me/account/delete", headers(person), {
        method: "POST",
        body: { confirm: "DELETE" },
      }),
      ctx(),
    );
    expect(response.status).toBe(204);
  }
});

/** An own Library entry as its profile twin should read. */
function asProfile(page: V1Library): V1ProfileLibrary {
  return v1ProfileLibrarySchema.parse({
    ...page,
    entries: page.entries.map((entry) => ({
      ...entry,
      rating: entry.type === "tv" ? entry.user.showRating : entry.user.rating,
    })),
  });
}

it.each(
  (["tv", "movie", "game"] as const).flatMap((type) =>
    libraryPages(type).map((page) => [type, libraryPath(page, type)] as const),
  ),
)(
  "shows a stranger the owner's own %s %s, page for page",
  async (type, path) => {
    let page: number | null = 1;
    let seen = 0;
    while (page !== null) {
      const query = `type=${type}&path=${path}&page=${page}`;
      const [own, theirs] = await Promise.all([
        ownLibrary.GET(
          req(`/api/v1/me/library?${query}`, headers(owner)),
          ctx(),
        ),
        read(viewer, owner.id, query),
      ]);
      expect([own.status, theirs.status], query).toEqual([200, 200]);
      const mine = v1LibrarySchema.parse(await own.json());
      const body = await theirs.json();
      expect(body, query).toEqual(asProfile(mine));
      seen += body.entries.length;
      page = page < 3 ? mine.nextPage : null;
    }
    expect(seen).toBeGreaterThan(0);
  },
);

it("answers a page past the end empty, with the real total", async () => {
  const body = await (
    await read(viewer, owner.id, "type=movie&path=/watched&page=9")
  ).json();
  expect(body).toMatchObject({ entries: [], total: 55, nextPage: null });
});

it("finds an exact name in any case, and nothing else", async () => {
  expect(await accessOf(viewer, owner.username.toUpperCase())).toBe("full");
  expect(await accessOf(owner, owner.username)).toBe("self");
  expect(await accessOf(viewer, owner.username.slice(0, -1))).toBe(404);
  // `blocked` has a name but never chose who may see it.
  expect(await accessOf(viewer, blocked.username)).toBe(404);
  expect((await read(viewer, blocked.id, FIRST)).status).toBe(404);
});

it("follows the owner's choices from one request to the next", async () => {
  await choose(owner, "private");
  try {
    expect(await accessOf(viewer, owner.username)).toBe("limited");
    expect((await read(viewer, owner.id, FIRST)).status).toBe(404);
    expect((await read(owner, owner.id, FIRST)).status).toBe(200);

    // A waiting request opens nothing; an approved one opens everything.
    await must(viewer.client.rpc("follow_user", { p_user_id: owner.id }));
    expect((await read(viewer, owner.id, FIRST)).status).toBe(404);
    await must(owner.client.rpc("approve_follow", { p_user_id: viewer.id }));
    expect(await accessOf(viewer, owner.username)).toBe("full");
    expect((await read(viewer, owner.id, FIRST)).status).toBe(200);
    await must(owner.client.rpc("remove_follower", { p_user_id: viewer.id }));
    expect((await read(viewer, owner.id, FIRST)).status).toBe(404);
  } finally {
    await choose(owner, "public");
  }
});

it("hides a blocker, and leaves the blocker only the name", async () => {
  // Someone who has not chosen cannot be found, so cannot be blocked either.
  await choose(blocked, "public");
  await must(owner.client.rpc("block_user", { p_user_id: blocked.id }));
  expect(await accessOf(blocked, owner.username)).toBe(404);
  expect((await read(blocked, owner.id, FIRST)).status).toBe(404);
  expect(await accessOf(owner, blocked.username)).toBe("blocked_by_you");
  expect((await read(owner, blocked.id, FIRST)).status).toBe(404);
});

it("refuses the way around the cap", async () => {
  const direct = await viewer.client.rpc("get_profile", {
    p_username: owner.username,
  });
  expect(direct.error?.code).toBe("42501");
  const log = await viewer.client
    .from("profile_lookup_log")
    .delete()
    .gt("id", 0);
  expect(log.error?.code).toBe("42501");
});

it("answers 429 from the 301st lookup in an hour", async () => {
  // `blocked` has looked up once. Straight to the function, twenty at a time.
  for (let sent = 0; sent < 300; sent += 20) {
    await Promise.all(
      Array.from({ length: 20 }, () =>
        blocked.client.rpc("find_profile", { p_username: "nobody_here" }),
      ),
    );
  }
  expect(await accessOf(blocked, viewer.username)).toBe(429);
  expect(await accessOf(viewer, owner.username)).toBe("full");
}, 30_000);
