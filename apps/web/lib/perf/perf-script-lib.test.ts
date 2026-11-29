import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  classifyCache,
  isLocal,
  loadEnv,
  median,
  parseServerTiming,
  percentile,
  redact,
  signIn,
  timedRequest,
} from "../../../../scripts/perf/lib";

/**
 * The pure readers and the one timed request behind `pnpm perf:api`
 * (spec 0037). The scripts sit outside every workspace package, so their
 * tests live here, beside the counter they read back, the way
 * `perf-route-map.test.ts` already imports `scripts/perf/routes`.
 */

describe("parseServerTiming", () => {
  // covers: AC-1, AC-6. The script reads back the header the API writes.
  it("reads the db and auth counts from the API's header", () => {
    expect(parseServerTiming('db;dur=0;desc="3", auth;dur=0;desc="1"')).toEqual(
      { db: 3, auth: 1 },
    );
  });

  it("reads zeros as zero, not as missing", () => {
    expect(parseServerTiming('db;dur=0;desc="0", auth;dur=0;desc="0"')).toEqual(
      { db: 0, auth: 0 },
    );
  });

  // covers: AC-2. A missing header is never read as "no calls".
  it("returns null counts when the header is absent", () => {
    expect(parseServerTiming(null)).toEqual({ db: null, auth: null });
  });

  it("keeps an entry the header leaves out as null", () => {
    expect(parseServerTiming('db;dur=0;desc="2"')).toEqual({
      db: 2,
      auth: null,
    });
  });

  it("ignores entries other than db and auth", () => {
    expect(
      parseServerTiming('cdn-cache;desc="HIT", edge;dur=4, db;desc="1"'),
    ).toEqual({ db: 1, auth: null });
  });

  it("returns null for an entry with no desc or a non numeric one", () => {
    expect(parseServerTiming("db;dur=5, auth;desc=lots")).toEqual({
      db: null,
      auth: null,
    });
  });
});

describe("classifyCache", () => {
  // covers: AC-4, AC-6. Netlify and Vercel report the CDN differently.
  it("is none when no CDN header came back", () => {
    expect(classifyCache(null)).toBe("none");
    expect(classifyCache("")).toBe("none");
  });

  it.each(["HIT", "STALE", "PRERENDER", "hit"])(
    "reads Vercel's %s as a hit",
    (value) => {
      expect(classifyCache(value)).toBe("hit");
    },
  );

  it.each(["MISS", "BYPASS", "EXPIRED"])(
    "reads Vercel's %s as a miss",
    (value) => {
      expect(classifyCache(value)).toBe("miss");
    },
  );

  it("reads Netlify's durable cache hit as a hit", () => {
    expect(classifyCache('"Netlify Durable"; hit')).toBe("hit");
  });

  it("reads a Netlify edge that forwarded to the function as a miss", () => {
    expect(classifyCache('"Netlify Edge"; fwd=miss')).toBe("miss");
  });

  it("reads a hit on any layer as a hit when the edge forwarded to it", () => {
    expect(
      classifyCache('"Netlify Durable"; hit, "Netlify Edge"; fwd=stale'),
    ).toBe("hit");
  });

  it("reads every layer forwarding as a miss", () => {
    expect(
      classifyCache(
        '"Netlify Durable"; fwd=miss; stored, "Netlify Edge"; fwd=miss',
      ),
    ).toBe("miss");
  });
});

describe("percentile and median", () => {
  const ten = [10, 1, 9, 2, 8, 3, 7, 4, 6, 5];

  it("uses the nearest rank on sorted values", () => {
    expect(percentile(ten, 50)).toBe(5);
    expect(percentile(ten, 95)).toBe(10);
    expect(percentile(ten, 90)).toBe(9);
  });

  it("clamps p0 to the smallest value and p100 to the largest", () => {
    expect(percentile(ten, 0)).toBe(1);
    expect(percentile(ten, 100)).toBe(10);
  });

  // covers: AC-10. No samples gives no number, never zero.
  it("returns null for no values", () => {
    expect(percentile([], 95)).toBeNull();
    expect(median([])).toBeNull();
  });

  it("returns the one value for a single sample", () => {
    expect(percentile([42], 95)).toBe(42);
    expect(median([42])).toBe(42);
  });

  it("leaves the caller's array unsorted", () => {
    const values = [3, 1, 2];
    percentile(values, 50);
    expect(values).toEqual([3, 1, 2]);
  });

  it("takes the lower middle for an even count", () => {
    expect(median([4, 1, 3, 2])).toBe(2);
  });
});

describe("isLocal", () => {
  // Key invariant: a local number is never saved as a baseline.
  it.each([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://[::1]:3000",
  ])("treats %s as this machine", (base) => {
    expect(isLocal(base)).toBe(true);
  });

  it.each(["https://bestats-app.netlify.app", "https://bestats.vercel.app"])(
    "treats %s as a real host",
    (base) => {
      expect(isLocal(base)).toBe(false);
    },
  );
});

describe("redact", () => {
  // covers: AC-8.
  it("hides any Bearer value", () => {
    expect(redact("Authorization: Bearer abc.def-ghi_jkl")).toBe(
      "Authorization: Bearer [redacted]",
    );
  });

  it("hides JWT shaped text", () => {
    expect(redact("token eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl end")).toBe(
      "token [jwt] end",
    );
  });

  it("leaves ordinary text alone", () => {
    expect(redact("GET /api/v1/shows/1396 200")).toBe(
      "GET /api/v1/shows/1396 200",
    );
  });
});

describe("signIn", () => {
  const env = {
    apiBase: "https://api.test",
    supabaseUrl: "https://project.supabase.test",
    publishableKey: "sb_publishable_test",
    email: "measure@example.test",
    password: "correct horse battery staple",
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // covers: AC-8. Every credential the script learns is redacted afterwards.
  it("returns the token and redacts the email, password, token and user ID", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        access_token: "opaque-token-123",
        user: { id: "uid-9" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const token = await signIn(env);

    expect(token).toBe("opaque-token-123");
    expect(
      redact(
        `${env.email} ${env.password} opaque-token-123 uid-9 stays visible`,
      ),
    ).toBe("[redacted] [redacted] [redacted] [redacted] stays visible");
  });

  // covers: AC-9. A password grant with the public key, never a sign up.
  it("uses the password grant with the publishable key", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      // A long token: `redact` keeps every secret for the module's life,
      // so a short one would blank that letter in later tests.
      Response.json({ access_token: "grant-check-token-456" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await signIn(env);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://project.supabase.test/auth/v1/token?grant_type=password",
    );
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).apikey).toBe(
      "sb_publishable_test",
    );
  });

  it("exits with a redacted message when the sign in fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: "invalid" }, { status: 400 })),
    );
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(signIn(env)).rejects.toThrow("exit");

    expect(exit).toHaveBeenCalledWith(1);
    const printed = String(error.mock.calls[0][0]);
    expect(printed).toContain("failed with 400");
    expect(printed).not.toContain(env.email);
  });

  it("exits when the answer has no token, even with a 200", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({})),
    );
    vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(signIn(env)).rejects.toThrow("exit");
  });
});

describe("loadEnv", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lets shell variables win and drops trailing slashes from the URLs", () => {
    vi.stubEnv("PERF_API_BASE", "https://other.host///");
    vi.stubEnv("PERF_SUPABASE_URL", " https://project.supabase.test/ ");
    vi.stubEnv("PERF_SUPABASE_PUBLISHABLE_KEY", "key");
    vi.stubEnv("PERF_ACCOUNT_EMAIL", "a@b.test");
    vi.stubEnv("PERF_ACCOUNT_PASSWORD", "pw");

    expect(loadEnv(true)).toEqual({
      apiBase: "https://other.host",
      supabaseUrl: "https://project.supabase.test",
      publishableKey: "key",
      email: "a@b.test",
      password: "pw",
    });
  });
});

describe("timedRequest", () => {
  let server: Server;
  let base: string;
  const seen: { headers: Record<string, unknown>; body: string }[] = [];
  const json = JSON.stringify({ hello: "world".repeat(200) });

  beforeAll(async () => {
    server = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => {
        body += chunk;
      });
      request.on("end", () => {
        seen.push({ headers: request.headers, body });
        if (request.url === "/gzip") {
          const zipped = gzipSync(json);
          response.writeHead(200, {
            "Content-Type": "application/json",
            "Content-Encoding": "gzip",
            "Cache-Status": '"Netlify Durable"; hit',
            "Server-Timing": 'db;dur=0;desc="2", auth;dur=0;desc="1"',
          });
          response.end(zipped);
          return;
        }
        if (request.url === "/refused") {
          response.writeHead(401, { "Server-Timing": 'db;desc="0"' });
          response.end("{}");
          return;
        }
        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(json);
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  // covers: AC-6. Wire bytes are what crossed the wire, before decoding.
  it("counts wire bytes of a compressed body and reads every header", async () => {
    const sample = await timedRequest({ base, path: "/gzip", method: "GET" });

    expect(sample).toMatchObject({
      status: 200,
      wireBytes: gzipSync(json).length,
      contentEncoding: "gzip",
      cacheStatus: '"Netlify Durable"; hit',
      cache: "hit",
      db: 2,
      auth: 1,
      error: null,
    });
    expect(sample.wireBytes).toBeLessThan(Buffer.byteLength(json));
    expect(sample.ms).toBeGreaterThanOrEqual(0);
    expect(sample.body).toBeUndefined();
  });

  it("keeps the raw body only when asked", async () => {
    const sample = await timedRequest({
      base,
      path: "/plain",
      method: "GET",
      keepBody: true,
    });

    expect(sample.body?.toString()).toBe(json);
    expect(sample.cache).toBe("none");
    expect(sample.db).toBeNull();
  });

  it("sends the app version, the token and a JSON body", async () => {
    const mobileVersion = (
      JSON.parse(
        readFileSync(
          new URL("../../../mobile/app.json", import.meta.url),
          "utf8",
        ),
      ) as { expo: { version: string } }
    ).expo.version;
    seen.length = 0;

    await timedRequest({
      base,
      path: "/plain",
      method: "PUT",
      token: "tok",
      body: { watched: true },
      encoding: "identity",
    });

    const { headers, body } = seen[0];
    expect(headers["x-bestats-app-version"]).toBe(mobileVersion);
    expect(headers.authorization).toBe("Bearer tok");
    expect(headers["accept-encoding"]).toBe("identity");
    expect(headers["content-type"]).toBe("application/json");
    expect(JSON.parse(body)).toEqual({ watched: true });
  });

  it("sends no Authorization header without a token", async () => {
    seen.length = 0;

    await timedRequest({ base, path: "/plain", method: "GET", token: null });

    expect(seen[0].headers.authorization).toBeUndefined();
  });

  // covers: AC-10. A refusal is recorded on the sample, never retried.
  it("records a non 2xx answer as an error on the sample", async () => {
    seen.length = 0;

    const sample = await timedRequest({
      base,
      path: "/refused",
      method: "GET",
    });

    expect(sample.status).toBe(401);
    expect(sample.error).toBe("status 401");
    expect(sample.db).toBe(0);
    expect(seen).toHaveLength(1);
  });

  it("records a refused connection as a network error with status 0", async () => {
    const closed = createServer();
    await new Promise<void>((resolve) =>
      closed.listen(0, "127.0.0.1", resolve),
    );
    const port = (closed.address() as AddressInfo).port;
    await new Promise<void>((resolve) => closed.close(() => resolve()));

    const sample = await timedRequest({
      base: `http://127.0.0.1:${port}`,
      path: "/",
      method: "GET",
    });

    expect(sample).toMatchObject({
      status: 0,
      wireBytes: 0,
      cache: "none",
      db: null,
      auth: null,
      error: "network",
    });
  });
});
