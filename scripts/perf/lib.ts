/**
 * Shared plumbing for the perf scripts (spec 0037): the env file, the
 * measure account's sign in, redaction, one timed HTTP request, and the
 * `Server-Timing` and CDN cache readers.
 *
 * Built on Node's own `https` and `fetch` only, since the scripts sit outside
 * any workspace package and so cannot resolve the app's dependencies. The raw
 * `https` request is what lets `perf:api` count wire bytes: `fetch` decodes a
 * compressed body before the script can see its size.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = join(HERE, "..", "..");
export const RAW_DIR = join(REPO_ROOT, "docs", "perf", "raw");

/** The env file holding the measure account; gitignored by `.env*`. */
const ENV_FILE = join(HERE, ".env.perf.local");

export type PerfEnv = {
  apiBase: string;
  supabaseUrl: string;
  publishableKey: string;
  email: string;
  password: string;
};

/**
 * Reads `scripts/perf/.env.perf.local`, never the app's env (spec 0037,
 * Configuration required). A variable already set in the shell wins, so
 * `PERF_API_BASE=... pnpm perf:api` points one run at another host.
 *
 * @param needAccount False for a run that signs in as nobody.
 */
export function loadEnv(needAccount: boolean): PerfEnv {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const read = (name: string, required: boolean) => {
    const value = process.env[name]?.trim() ?? "";
    if (required && !value) {
      fail(
        `${name} is not set. Copy scripts/perf/.env.perf.example to scripts/perf/.env.perf.local and fill it in.`,
      );
    }
    return value;
  };
  return {
    apiBase: read("PERF_API_BASE", true).replace(/\/+$/, ""),
    supabaseUrl: read("PERF_SUPABASE_URL", needAccount).replace(/\/+$/, ""),
    publishableKey: read("PERF_SUPABASE_PUBLISHABLE_KEY", needAccount),
    email: read("PERF_ACCOUNT_EMAIL", needAccount),
    password: read("PERF_ACCOUNT_PASSWORD", needAccount),
  };
}

const secrets = new Set<string>();

/**
 * Hides every credential the script holds from a string about to be printed
 * or saved (spec 0037, AC-8): the token, the email, the password, the user
 * ID, and any `Bearer` value or JWT shaped text that slipped through.
 */
export function redact(text: string): string {
  let out = text;
  for (const secret of secrets) {
    if (secret) out = out.split(secret).join("[redacted]");
  }
  return out
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, "[jwt]");
}

/** Prints a redacted error and exits. */
export function fail(message: string): never {
  console.error(redact(message));
  process.exit(1);
}

/**
 * Signs in as the measure account with Supabase Auth's password grant and
 * keeps the access token in memory only (spec 0037, AC-8). It never signs
 * up: you create the account in the app and confirm its email by hand
 * (AC-9). The publishable key is the public one; no service role key exists
 * anywhere in the scripts (AGENTS.md section 5).
 */
export async function signIn(env: PerfEnv): Promise<string> {
  secrets.add(env.email);
  secrets.add(env.password);
  const response = await fetch(
    `${env.supabaseUrl}/auth/v1/token?grant_type=password`,
    {
      method: "POST",
      headers: {
        apikey: env.publishableKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: env.email, password: env.password }),
    },
  );
  const body = (await response.json().catch(() => null)) as {
    access_token?: string;
    user?: { id?: string };
  } | null;
  if (!response.ok || !body?.access_token) {
    fail(`Sign in as the measure account failed with ${response.status}.`);
  }
  secrets.add(body.access_token);
  if (body.user?.id) secrets.add(body.user.id);
  return body.access_token;
}

/** The app version the API checks, read from the mobile app's `app.json`. */
export function appVersion(): string {
  const json = JSON.parse(
    readFileSync(join(REPO_ROOT, "apps", "mobile", "app.json"), "utf8"),
  ) as { expo: { version: string } };
  return json.expo.version;
}

/** The commit the run measured. */
export function commit(): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT })
      .toString()
      .trim();
  } catch {
    return "unknown";
  }
}

/** Today's UTC day, for file names. */
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Writes one raw JSON file into `docs/perf/raw/`, redacted. */
export function writeRaw(name: string, data: unknown): string {
  mkdirSync(RAW_DIR, { recursive: true });
  const file = join(RAW_DIR, `${today()}-${name}.json`);
  writeFileSync(file, `${redact(JSON.stringify(data, null, 2))}\n`);
  return file;
}

/** One request's measurements. */
export type Sample = {
  /** Wall time from sending to the last body byte, in ms. */
  ms: number;
  /** 0 when no answer arrived (network error or timeout). */
  status: number;
  /** Body bytes as they crossed the wire. */
  wireBytes: number;
  contentEncoding: string | null;
  /** `Cache-Status` (Netlify) or `x-vercel-cache` (Vercel), raw. */
  cacheStatus: string | null;
  cache: "hit" | "miss" | "none";
  /** Calls the API reported in `Server-Timing`, null when absent. */
  db: number | null;
  auth: number | null;
  /** Set when the sample failed: a status, a timeout or a network error. */
  error: string | null;
  /** The decoded body, kept only when the caller asks for it. */
  body?: Buffer;
};

export const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Sends one request and measures it (spec 0037, AC-6): wall time with
 * `performance.now()` until the body is fully read, the wire byte count of
 * the raw stream, and the headers the report needs. It never retries: a
 * refusal is recorded on the sample (AC-10).
 */
export function timedRequest(options: {
  base: string;
  path: string;
  method: string;
  token?: string | null;
  body?: unknown;
  encoding?: "br, gzip" | "identity";
  keepBody?: boolean;
}): Promise<Sample> {
  const url = new URL(`${options.base}${options.path}`);
  const client = url.protocol === "https:" ? https : http;
  const payload =
    options.body === undefined ? undefined : JSON.stringify(options.body);
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Encoding": options.encoding ?? "br, gzip",
    "X-BeStats-App-Version": appVersion(),
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (payload !== undefined) {
    headers["Content-Type"] = "application/json";
    headers["Content-Length"] = String(Buffer.byteLength(payload));
  }

  return new Promise((resolve) => {
    const startedAt = performance.now();
    const done = (sample: Omit<Sample, "ms">) =>
      resolve({ ms: performance.now() - startedAt, ...sample });
    const empty = {
      status: 0,
      wireBytes: 0,
      contentEncoding: null,
      cacheStatus: null,
      cache: "none" as const,
      db: null,
      auth: null,
    };

    const request = client.request(
      url,
      { method: options.method, headers, timeout: REQUEST_TIMEOUT_MS },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("error", () => done({ ...empty, error: "network" }));
        response.on("end", () => {
          const raw = Buffer.concat(chunks);
          const status = response.statusCode ?? 0;
          const cacheStatus =
            header(response.headers["cache-status"]) ??
            header(response.headers["x-vercel-cache"]);
          const timing = parseServerTiming(
            header(response.headers["server-timing"]),
          );
          done({
            status,
            wireBytes: raw.length,
            contentEncoding: header(response.headers["content-encoding"]),
            cacheStatus,
            cache: classifyCache(cacheStatus),
            db: timing.db,
            auth: timing.auth,
            error: status >= 200 && status < 300 ? null : `status ${status}`,
            ...(options.keepBody ? { body: raw } : {}),
          });
        });
      },
    );
    request.on("timeout", () => request.destroy(new Error("timeout")));
    request.on("error", (error) =>
      done({
        ...empty,
        error: error.message === "timeout" ? "timeout" : "network",
      }),
    );
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}

function header(value: string | string[] | undefined): string | null {
  if (value === undefined) return null;
  return Array.isArray(value) ? value.join(", ") : value;
}

/**
 * Reads the API's `Server-Timing` back into call counts. A missing entry is
 * null, never zero, so a missing header is not read as "no calls".
 */
export function parseServerTiming(value: string | null): {
  db: number | null;
  auth: number | null;
} {
  const out: { db: number | null; auth: number | null } = {
    db: null,
    auth: null,
  };
  for (const entry of value?.split(",") ?? []) {
    const [name, ...params] = entry.trim().split(";");
    if (name !== "db" && name !== "auth") continue;
    const desc = params.find((param) => param.startsWith("desc="));
    const count = Number(desc?.slice(5).replace(/"/g, ""));
    if (Number.isFinite(count)) out[name] = count;
  }
  return out;
}

/**
 * Whether a CDN served the answer (spec 0037, AC-4 and AC-6). Netlify's
 * `Cache-Status` lists each cache layer, and its edge says `hit` when it
 * served the answer, `fwd=miss` (or another `fwd=`) when it went on to the
 * function. Vercel's `x-vercel-cache` says `HIT` or `STALE` for a cached
 * answer. No header at all is `none`: a function answer with no CDN in front.
 */
export function classifyCache(value: string | null): "hit" | "miss" | "none" {
  if (!value) return "none";
  const lower = value.toLowerCase();
  if (lower === "hit" || lower === "stale" || lower === "prerender") {
    return "hit";
  }
  if (lower === "miss" || lower === "bypass" || lower === "expired") {
    return "miss";
  }
  const layers = lower.split(",").map((layer) => layer.trim());
  if (
    layers.some((layer) => /;\s*hit\b/.test(layer) && !layer.includes("fwd="))
  ) {
    return "hit";
  }
  return "miss";
}

/** The p-th percentile (0 to 100) by nearest rank; null for no values. */
export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

/** The median, or null for no values. */
export function median(values: number[]): number | null {
  return percentile(values, 50);
}

/**
 * True for a base URL that is this machine, whose numbers are never saved
 * (spec 0037, key invariants). `URL` keeps the brackets on an IPv6 hostname,
 * so the loopback address reads `[::1]`, never `::1`.
 */
export function isLocal(base: string): boolean {
  const host = new URL(base).hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}
