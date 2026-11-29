/**
 * `pnpm perf:api`: times every route in the route map against one API host
 * (spec 0037, AC-6, AC-7, AC-10).
 *
 * Per read: one cold request recorded on its own, then 20 sequential warm
 * requests giving p50 and p95 of wall time, wire and decoded bytes, the
 * `db` and `auth` call counts, and the CDN cache status per sample. The
 * episode write runs as 20 mark then unmark pairs on the measure account and
 * always puts the episode back, even when the run fails or you press Ctrl+C.
 *
 * Flags: `--only <name prefix>` limits the reads (for the thin thread, for
 * example `--only shows.1396`), `--no-write` skips the episode pairs.
 * A run against localhost prints its table but never saves raw JSON, since a
 * local number is never a baseline (spec 0037, key invariants).
 */

import {
  appVersion,
  commit,
  isLocal,
  loadEnv,
  median,
  percentile,
  redact,
  type Sample,
  signIn,
  timedRequest,
  writeRaw,
} from "./lib.ts";
import { EPISODE_WRITE, READS, type RouteEntry } from "./routes.ts";

const WARM_SAMPLES = 20;

const args = process.argv.slice(2);
const only = flag("--only");
const skipWrite = args.includes("--no-write");

function flag(name: string): string | null {
  const index = args.indexOf(name);
  return index >= 0 ? (args[index + 1] ?? null) : null;
}

const reads = only
  ? READS.filter((entry) => entry.name.startsWith(only))
  : READS;
const runWrite = !skipWrite && (!only || EPISODE_WRITE.name.startsWith(only));
const needAccount = runWrite || reads.some((entry) => entry.auth);

const env = loadEnv(needAccount);
const token = needAccount ? await signIn(env) : null;

type RouteResult = {
  screen: string;
  name: string;
  method: string;
  route: string;
  path: string;
  status: "complete" | "incomplete";
  cold: Sample;
  warm: Sample[];
  decodedBytes: number | null;
  summary: Summary;
};

type Summary = {
  p50: number | null;
  p95: number | null;
  wireBytes: number | null;
  /** Median counts over samples the CDN missed or bypassed (cost, AC-6). */
  db: number | null;
  auth: number | null;
  missSamples: number;
  hitSamples: number;
  /** p50 of CDN hit samples alone, reported as their own group. */
  hitP50: number | null;
};

/**
 * Percentiles and sizes come from the warm samples alone; the call counts
 * pool every sample the CDN missed, the cold one included, so a route whose
 * warm samples were all CDN hits still reports what its fill cost (AC-6).
 */
function summarize(samples: Sample[], cold: Sample): Summary {
  const good = samples.filter((sample) => sample.error === null);
  const complete =
    good.length >= WARM_SAMPLES && good.length === samples.length;
  const times = good.map((sample) => sample.ms);
  const fresh = [cold, ...good].filter(
    (sample) => sample.error === null && sample.cache !== "hit",
  );
  const hits = good.filter((sample) => sample.cache === "hit");
  const counts = (key: "db" | "auth") =>
    median(
      fresh
        .map((sample) => sample[key])
        .filter((value): value is number => value !== null),
    );
  return {
    // Never a percentile from fewer than 20 good samples (AC-10).
    p50: complete ? percentile(times, 50) : null,
    p95: complete ? percentile(times, 95) : null,
    wireBytes: median(good.map((sample) => sample.wireBytes)),
    db: counts("db"),
    auth: counts("auth"),
    missSamples: fresh.length,
    hitSamples: hits.length,
    hitP50: median(hits.map((sample) => sample.ms)),
  };
}

const strip = ({ body: _body, ...sample }: Sample) => sample;

async function measureRead(entry: RouteEntry): Promise<RouteResult> {
  const send = (encoding?: "identity") =>
    timedRequest({
      base: env.apiBase,
      path: entry.path,
      method: entry.method,
      token: entry.auth ? token : null,
      encoding,
    });
  const cold = await send();
  const warm: Sample[] = [];
  for (let i = 0; i < WARM_SAMPLES; i++) warm.push(await send());
  const identity = await send("identity");
  const failed = [cold, ...warm].some((sample) => sample.error !== null);
  return {
    screen: entry.screen,
    name: entry.name,
    method: entry.method,
    route: entry.route,
    path: entry.path,
    status: failed ? "incomplete" : "complete",
    cold: strip(cold),
    warm: warm.map(strip),
    decodedBytes: identity.error === null ? identity.wireBytes : null,
    summary: summarize(warm, cold),
  };
}

/** The episode the pairs write, and whether it is marked right now. */
type Target = { episodeId: number; showId: number; season: number };

async function readJson(path: string, auth: boolean): Promise<unknown> {
  const sample = await timedRequest({
    base: env.apiBase,
    path,
    method: "GET",
    token: auth ? token : null,
    encoding: "identity",
    keepBody: true,
  });
  if (sample.error !== null || !sample.body) {
    throw new Error(`GET ${path} failed: ${sample.error}`);
  }
  return JSON.parse(sample.body.toString("utf8"));
}

async function watchedIds(
  showId: number,
  season: number,
): Promise<Set<number>> {
  const state = (await readJson(
    `/api/v1/me/shows/${showId}/seasons/${season}`,
    true,
  )) as { episodes: { episodeId: number; watchedAt: string | null }[] };
  return new Set(
    state.episodes
      .filter((episode) => episode.watchedAt !== null)
      .map((episode) => episode.episodeId),
  );
}

/**
 * The first aired, unmarked regular episode of the long show's season, read
 * before writing (spec 0037, Value sourcing). Air dates are UTC days.
 */
async function findTarget(): Promise<Target> {
  const { showId, season } = EPISODE_WRITE;
  const catalog = (await readJson(
    `/api/v1/shows/${showId}/seasons/${season}`,
    false,
  )) as { episodes: { id: number; airDate: string | null }[] };
  const marked = await watchedIds(showId, season);
  const todayUtc = new Date().toISOString().slice(0, 10);
  const episode = catalog.episodes.find(
    (candidate) =>
      candidate.airDate !== null &&
      candidate.airDate <= todayUtc &&
      !marked.has(candidate.id),
  );
  if (!episode) {
    throw new Error(
      `Season ${season} of show ${showId} has no unmarked aired episode; unmark one in the app and run again.`,
    );
  }
  return { episodeId: episode.id, showId, season };
}

function putWatched(target: Target, watched: boolean) {
  return timedRequest({
    base: env.apiBase,
    path: `/api/v1/me/episodes/${target.episodeId}`,
    method: "PUT",
    token,
    body: { showId: target.showId, season: target.season, watched },
  });
}

/**
 * 20 mark then unmark pairs (spec 0037, AC-7). A `finally` block and a
 * SIGINT handler unmark the episode, so the account ends every run with the
 * marks it started with; the end state is checked, not assumed.
 */
async function measureWrite(): Promise<RouteResult[]> {
  const target = await findTarget();
  let restoring: Promise<unknown> | null = null;
  const restore = () => {
    restoring ??= putWatched(target, false);
    return restoring;
  };
  const onSigint = () => {
    console.error("\nInterrupted: unmarking the episode before exit.");
    restore().finally(() => process.exit(130));
  };
  process.once("SIGINT", onSigint);

  const marks: Sample[] = [];
  const unmarks: Sample[] = [];
  try {
    for (let i = 0; i < WARM_SAMPLES + 1; i++) {
      marks.push(await putWatched(target, true));
      unmarks.push(await putWatched(target, false));
    }
  } finally {
    await restore();
    process.removeListener("SIGINT", onSigint);
    const still = await watchedIds(target.showId, target.season);
    if (still.has(target.episodeId)) {
      console.error(
        "The measure episode is still marked after the run; unmark it in the app.",
      );
      process.exitCode = 1;
    }
  }

  const result = (label: string, samples: Sample[]): RouteResult => {
    const [cold, ...warm] = samples;
    return {
      screen: EPISODE_WRITE.screen,
      name: `${EPISODE_WRITE.name}.${label}`,
      method: EPISODE_WRITE.method,
      route: EPISODE_WRITE.route,
      path: "/api/v1/me/episodes/[episodeId]",
      status: samples.some((sample) => sample.error !== null)
        ? "incomplete"
        : "complete",
      cold: strip(cold),
      warm: warm.map(strip),
      decodedBytes: null,
      summary: summarize(warm, cold),
    };
  };
  return [result("mark", marks), result("unmark", unmarks)];
}

const results: RouteResult[] = [];
try {
  for (const entry of reads) {
    process.stdout.write(`${entry.name} ... `);
    const result = await measureRead(entry);
    results.push(result);
    console.log(result.status);
  }
  if (runWrite) {
    process.stdout.write(`${EPISODE_WRITE.name} ... `);
    results.push(...(await measureWrite()));
    console.log("done");
  }
} catch (error) {
  console.error(redact(error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
}

const ms = (value: number | null) => (value === null ? "-" : value.toFixed(0));
console.table(
  results.map((result) => ({
    route: result.name,
    status: result.status,
    cold: ms(result.cold.ms),
    p50: ms(result.summary.p50),
    p95: ms(result.summary.p95),
    wire: result.summary.wireBytes ?? "-",
    decoded: result.decodedBytes ?? "-",
    db: result.summary.db ?? "-",
    auth: result.summary.auth ?? "-",
    "cdn hit": `${result.summary.hitSamples}/${WARM_SAMPLES}`,
  })),
);

if (isLocal(env.apiBase)) {
  console.log("Local run: numbers are a check only and are not saved.");
} else if (results.length > 0) {
  const file = writeRaw("api", {
    kind: "perf:api",
    base: env.apiBase,
    commit: commit(),
    appVersion: appVersion(),
    ranAt: new Date().toISOString(),
    node: process.version,
    platform: process.platform,
    warmSamples: WARM_SAMPLES,
    routes: results,
  });
  console.log(`Saved ${file}`);
}
