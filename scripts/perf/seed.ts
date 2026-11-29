/**
 * `pnpm perf:seed`: builds the measure account's library to the recipe in
 * `recipe.ts`, through `/api/v1` only (spec 0037, AC-9).
 *
 * It reads the account's states first and writes only what is missing, so a
 * second run on a seeded account sends no write. It never signs up and never
 * removes anything: a title in a different state than the recipe says is
 * reported as drift for you to fix in the app. It acts only as the measure
 * account, under the same Row Level Security as any user (AGENTS.md
 * section 5).
 */

import { fail, loadEnv, redact, signIn, timedRequest } from "./lib.ts";
import {
  FULLY_MARKED_SHOWS,
  GAMES,
  PLANNED_MOVIES,
  TRACKED_SHOWS,
  WATCHED_MOVIES,
} from "./recipe.ts";

const env = loadEnv(true);
const token = await signIn(env);

/** The most keys `me/titles` takes at once (core's `MAX_TITLE_KEYS`). */
const MAX_TITLE_KEYS = 40;

let writes = 0;
const drift: string[] = [];
const failures: string[] = [];

async function call(method: string, path: string, body?: unknown) {
  const sample = await timedRequest({
    base: env.apiBase,
    path,
    method,
    token,
    body,
    encoding: "identity",
    keepBody: true,
  });
  const json = sample.body?.length
    ? (JSON.parse(sample.body.toString("utf8")) as unknown)
    : null;
  return { ok: sample.error === null, status: sample.status, json };
}

async function write(method: string, path: string, body: unknown) {
  writes++;
  const result = await call(method, path, body);
  if (!result.ok) failures.push(`${method} ${path} answered ${result.status}`);
  return result.ok;
}

async function read<T>(path: string): Promise<T> {
  const result = await call("GET", path);
  if (!result.ok) fail(`GET ${path} answered ${result.status}`);
  return result.json as T;
}

type States = Record<string, Record<string, unknown>>;

async function states(keys: string[]): Promise<States> {
  const out: States = {};
  for (let i = 0; i < keys.length; i += MAX_TITLE_KEYS) {
    const batch = keys.slice(i, i + MAX_TITLE_KEYS);
    Object.assign(
      out,
      await read<States>(`/api/v1/me/titles?ids=${batch.join(",")}`),
    );
  }
  return out;
}

const keys = [
  ...TRACKED_SHOWS.map((id) => `tv:${id}`),
  ...[...PLANNED_MOVIES, ...WATCHED_MOVIES].map((id) => `movie:${id}`),
  ...GAMES.map(([id]) => `game:${id}`),
];
const before = await states(keys);

for (const id of TRACKED_SHOWS) {
  if (before[`tv:${id}`]?.tracked !== true) {
    await write("PUT", `/api/v1/me/shows/${id}/tracking`, undefined);
  }
}

for (const id of PLANNED_MOVIES) {
  const state = before[`movie:${id}`];
  if (state?.watchedAt)
    drift.push(`movie ${id} is watched, the recipe plans it`);
  else if (state?.planned !== true) {
    await write("PUT", `/api/v1/me/movies/${id}/watchlist`, { planned: true });
  }
}

for (const id of WATCHED_MOVIES) {
  if (!before[`movie:${id}`]?.watchedAt) {
    await write("PUT", `/api/v1/me/movies/${id}/watched`, { watched: true });
  }
}

for (const [id, status] of GAMES) {
  const current = before[`game:${id}`]?.status ?? null;
  if (current !== status) {
    if (current !== null)
      drift.push(`game ${id} was ${current}, set to ${status}`);
    await write("PUT", `/api/v1/me/games/${id}`, { status });
  }
}

type Progress = { kind: string; watched?: number; total?: number } | null;

for (const id of FULLY_MARKED_SHOWS) {
  const progress = before[`tv:${id}`]?.progress as Progress;
  if (progress?.kind === "counted" && progress.watched === progress.total) {
    continue;
  }
  const show = await read<{ seasons: { seasonNumber: number }[] }>(
    `/api/v1/shows/${id}`,
  );
  const todayUtc = new Date().toISOString().slice(0, 10);
  for (const { seasonNumber } of show.seasons) {
    if (seasonNumber === 0) continue;
    const catalog = await read<{
      episodes: { id: number; airDate: string | null }[];
    }>(`/api/v1/shows/${id}/seasons/${seasonNumber}`);
    const mine = await read<{
      episodes: { episodeId: number; watchedAt: string | null }[];
    }>(`/api/v1/me/shows/${id}/seasons/${seasonNumber}`);
    const marked = new Set(
      mine.episodes.filter((e) => e.watchedAt !== null).map((e) => e.episodeId),
    );
    const missing = catalog.episodes.some(
      (e) => e.airDate !== null && e.airDate <= todayUtc && !marked.has(e.id),
    );
    if (missing) {
      await write(
        "PUT",
        `/api/v1/me/shows/${id}/seasons/${seasonNumber}/watched`,
        { watched: true },
      );
    }
  }
}

console.log(`Writes sent: ${writes}${writes === 0 ? " (already seeded)" : ""}`);
for (const line of drift) console.log(`Drift: ${line}`);
for (const line of failures) console.error(redact(`Failed: ${line}`));
if (failures.length > 0) process.exitCode = 1;
