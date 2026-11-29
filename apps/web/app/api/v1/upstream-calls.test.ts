import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { NextRequest } from "next/server";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import gameFixture from "@/lib/igdb/__fixtures__/game-1942.json";
import { resetIgdbCredentialsCache } from "@/lib/igdb/env";
import { resetIgdbLimiter } from "@/lib/igdb/limiter";
import { resetIgdbTokenState } from "@/lib/igdb/token";
import genresMovie from "@/lib/tmdb/__fixtures__/genres-movie.json";
import season0 from "@/lib/tmdb/__fixtures__/season-1396-0.json";
import season1 from "@/lib/tmdb/__fixtures__/season-1396-1.json";
import tvFixture from "@/lib/tmdb/__fixtures__/tv-1396.json";
import aggregateCredits from "@/lib/tmdb/__fixtures__/tv-1396-aggregate-credits.json";
import tvExtras from "@/lib/tmdb/__fixtures__/tv-1396-extras.json";
import { resetTmdbTokenCache } from "@/lib/tmdb/env";

import {
  EPISODE_WRITE,
  READS,
  type RouteEntry,
  SAMPLES,
} from "../../../../../scripts/perf/routes";

/**
 * covers: spec 0037, AC-5. Each baseline route's real handler runs with
 * `fetch` stubbed from fixtures, on a cold cache (Vitest ignores `use cache`,
 * so every catalog read is a miss), and the upstream calls it makes are
 * counted by host: TMDB, IGDB (the Twitch token included), and Supabase,
 * split into `auth` and `db` by path. Each count must stay at or under its
 * ceiling in `upstream-ceilings.json`, so a change that adds calls fails CI.
 *
 * The live `Server-Timing` header cannot carry the catalog counts, because
 * Next.js fills a `use cache` read in a clean async context; this harness is
 * where they come from (spec 0037, build plan step 2).
 *
 * The bearer check is real: an `HS256` token makes `getClaims` ask Supabase
 * Auth (`/auth/v1/user`), as one auth call. The measure account's state is
 * empty here (PostgREST answers no rows), so `db` counts are the floor for
 * an empty library, not a heavy one.
 *
 * Rewrite the ceilings after a deliberate change with `pnpm perf:ceilings`
 * and review the diff. No network call is ever made.
 */
vi.mock("next/cache", () => ({
  cacheLife: () => {},
  cacheTag: () => {},
  updateTag: () => {},
  revalidateTag: () => {},
}));

const CEILINGS_FILE = fileURLToPath(
  new URL("./upstream-ceilings.json", import.meta.url),
);
const UPDATE = process.env.PERF_UPDATE_CEILINGS === "1";

type Counts = { tmdb: number; igdb: number; db: number; auth: number };
type Ceilings = Record<string, Counts>;

const ceilings: Ceilings = JSON.parse(readFileSync(CEILINGS_FILE, "utf8"));
const measured: Ceilings = {};

const SUPABASE = "https://perf.supabase.test";
const USER_ID = "00000000-0000-4000-8000-000000000001";

/** An unsigned `HS256` token: `getClaims` then verifies it through `getUser`. */
const TOKEN = [
  { alg: "HS256", typ: "JWT" },
  {
    sub: USER_ID,
    role: "authenticated",
    aud: "authenticated",
    exp: 4_102_444_800,
    iat: 1_700_000_000,
  },
]
  .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
  .concat(Buffer.from("signature").toString("base64url"))
  .join(".");

/** Vite's glob import; the app's tsconfig carries no `vite/client` types. */
const routes = (
  import.meta as unknown as {
    glob: (
      pattern: string,
    ) => Record<string, () => Promise<Record<string, unknown>>>;
  }
).glob("./**/route.ts");

let counts: Counts;

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const emptyPage = { page: 1, results: [], total_pages: 1, total_results: 0 };

/** One TMDB answer per endpoint shape, from the fixtures where they exist. */
function tmdbAnswer(url: URL): Response {
  const path = url.pathname.replace(/^\/3/, "");
  if (/^\/tv\/\d+$/.test(path)) return json(tvFixture);
  if (/^\/tv\/\d+\/aggregate_credits$/.test(path)) {
    return json(aggregateCredits);
  }
  if (/^\/tv\/\d+\/season\/0$/.test(path)) return json(season0);
  if (/^\/tv\/\d+\/season\/\d+$/.test(path)) return json(season1);
  if (/^\/tv\/\d+$/.test(path) || /^\/tv\/\d+\?/.test(path)) {
    return json(tvFixture);
  }
  if (/^\/genre\/(tv|movie)\/list$/.test(path)) return json(genresMovie);
  if (
    /^\/tv\/\d+\/(videos|recommendations|watch\/providers|content_ratings)$/.test(
      path,
    )
  ) {
    return json(tvExtras);
  }
  return json(emptyPage);
}

/** PostgREST: no rows for a read, the row echoed for a write. */
function postgrestAnswer(request: Request): Response {
  const wantsObject = request.headers
    .get("accept")
    ?.includes("vnd.pgrst.object");
  if (wantsObject) {
    return json(
      { code: "PGRST116", message: "no rows", details: null, hint: null },
      406,
    );
  }
  return json([], 200, { "Content-Range": "*/0" });
}

function stubFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      if (url.hostname === "api.themoviedb.org") {
        counts.tmdb++;
        return tmdbAnswer(url);
      }
      if (url.hostname === "id.twitch.tv") {
        counts.igdb++;
        return json({
          access_token: "test-token",
          expires_in: 5_000_000,
          token_type: "bearer",
        });
      }
      if (url.hostname === "api.igdb.com") {
        counts.igdb++;
        if (url.pathname.endsWith("/games")) return json([gameFixture]);
        if (url.pathname.endsWith("/platforms")) {
          return json([{ id: 130, name: "Nintendo Switch" }]);
        }
        return json([]);
      }
      if (url.origin === SUPABASE) {
        if (url.pathname.startsWith("/auth/v1/")) {
          counts.auth++;
          return json({
            id: USER_ID,
            aud: "authenticated",
            role: "authenticated",
            app_metadata: {},
            user_metadata: {},
            created_at: "2026-01-01T00:00:00Z",
          });
        }
        counts.db++;
        return postgrestAnswer(request);
      }
      throw new Error(`unexpected request to ${url.host}`);
    }),
  );
}

/** The route's params, read from its concrete path against its folder. */
function paramsFor(route: string, path: string): Record<string, string> {
  const pattern = route.split("/");
  const actual = path
    .replace(/^\/api\/v1\//, "")
    .split("?")[0]
    .split("/");
  const params: Record<string, string> = {};
  pattern.forEach((segment, index) => {
    const name = segment.match(/^\[(\w+)\]$/)?.[1];
    if (name) params[name] = decodeURIComponent(actual[index]);
  });
  return params;
}

/** The harness reads fixtures for Breaking Bad, so the long show maps to it. */
const fixturePath = (path: string) =>
  path.replaceAll(String(SAMPLES.longShow), String(SAMPLES.show));

async function run(
  entry: Pick<RouteEntry, "route" | "path" | "method" | "auth">,
  body?: unknown,
) {
  const load = routes[`./${entry.route}/route.ts`];
  if (!load) throw new Error(`no route file for ${entry.route}`);
  const handler = (await load())[entry.method] as (
    request: NextRequest,
    context: { params: Promise<Record<string, string>> },
  ) => Promise<Response>;
  const path = fixturePath(entry.path);
  const headers: Record<string, string> = { "X-BeStats-App-Version": "1.1.0" };
  if (entry.auth) headers.Authorization = `Bearer ${TOKEN}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return handler(
    new NextRequest(`http://localhost${path}`, {
      method: entry.method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve(paramsFor(entry.route, path)) },
  );
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  counts = { tmdb: 0, igdb: 0, db: 0, auth: 0 };
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "test-token");
  vi.stubEnv("IGDB_CLIENT_ID", "test-client-id");
  vi.stubEnv("IGDB_CLIENT_SECRET", "test-client-secret");
  resetTmdbTokenCache();
  resetIgdbCredentialsCache();
  resetIgdbTokenState();
  resetIgdbLimiter();
  stubFetch();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  warn.mockRestore();
});

afterAll(() => {
  if (UPDATE) {
    const sorted = Object.fromEntries(
      Object.entries(measured).sort(([a], [b]) => a.localeCompare(b)),
    );
    writeFileSync(CEILINGS_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
  }
});

function check(name: string) {
  measured[name] = { ...counts };
  if (UPDATE) return;
  const ceiling = ceilings[name];
  expect(
    ceiling,
    `${name} has no ceiling; run pnpm perf:ceilings`,
  ).toBeDefined();
  for (const kind of ["tmdb", "igdb", "db", "auth"] as const) {
    expect(counts[kind], `${name} ${kind}`).toBeLessThanOrEqual(ceiling[kind]);
  }
}

describe("upstream calls per baseline route, cold cache", () => {
  for (const entry of READS) {
    it(entry.name, async () => {
      const response = await run(entry);
      // A refusal would count a short path, not the route's real work.
      expect(response.status, entry.name).toBeLessThan(300);
      check(entry.name);
    });
  }

  it(`${EPISODE_WRITE.name}.mark`, async () => {
    const episodeId = season1.episodes[0].id;
    const response = await run(
      {
        route: EPISODE_WRITE.route,
        path: `/api/v1/me/episodes/${episodeId}`,
        method: EPISODE_WRITE.method,
        auth: true,
      },
      { showId: SAMPLES.show, season: SAMPLES.season, watched: true },
    );
    expect(response.status).toBeLessThan(300);
    check(`${EPISODE_WRITE.name}.mark`);
  });

  it("has no ceiling for a route the map no longer has", () => {
    if (UPDATE) return;
    const names = new Set([
      ...READS.map((entry) => entry.name),
      `${EPISODE_WRITE.name}.mark`,
    ]);
    expect(Object.keys(ceilings).filter((name) => !names.has(name))).toEqual(
      [],
    );
  });
});
