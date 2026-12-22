/**
 * Display formatting for catalog values.
 *
 * Every helper takes a value the TMDB module already normalized, so "missing"
 * has arrived as null and been handled by the caller. None of them invents a
 * value: each one only changes how a real value reads (AGENTS.md section 14).
 * Pure and dependency free, so both Server Components and tests can use them.
 */

import type { GameReleaseDate } from "./igdb/types";

/**
 * A runtime as `2h 19m`, `45m` under an hour, or `2h` on the hour
 * (spec 0006, AC-3).
 *
 * @param minutes A positive whole number of minutes.
 */
export function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

const VOTE_FORMAT = new Intl.NumberFormat("en-US");

/**
 * A TMDB vote count as `12,345 votes`, or `1 vote` (spec 0006, AC-7).
 *
 * The locale is pinned to `en-US` rather than left to the runtime, so the
 * server rendered text never differs by where the server happens to run.
 */
export function formatVoteCount(count: number): string {
  return `${VOTE_FORMAT.format(count)} ${count === 1 ? "vote" : "votes"}`;
}

/**
 * A vote count in a few characters for the detail page's stat strip
 * (prompts/media-detail-redesign.md, decision 6): `999 votes`, `5.6K votes`,
 * `41K votes`, `1.2M votes`, one decimal at most and none when it is 0.
 * Built by hand rather than with `Intl`'s compact notation, whose output
 * differs between Node and Hermes ICU builds (as `formatShortDate`).
 */
export function formatVoteCountCompact(count: number): string {
  const noun = count === 1 ? "vote" : "votes";
  return `${count < 1000 ? count : compact(count)} ${noun}`;
}

/** A count of 1000 or more as `5.6K` or `1.2M`, no decimal when it is 0. */
function compact(count: number): string {
  const [value, unit] =
    count < 999_950 ? [count / 1000, "K"] : [count / 1_000_000, "M"];
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${text}${unit}`;
}

/**
 * A whole count with English comma grouping, `1,234`, for a screen reader
 * (spec 0045, AC-9). Grouped by hand because the copy is English whatever the
 * device's locale, and Hermes and Node format through different ICU builds.
 *
 * @param count A non negative whole number.
 */
export function formatCountFull(count: number): string {
  return String(count).replace(/\B(?=(\d{3})+$)/g, ",");
}

/**
 * A count in a profile's narrow cells (spec 0045, AC-9): whole and grouped
 * below 10,000 (`1,234`), compact from there (`12.3K`), so four cells fit one
 * row. Zero reads `0`, a real count and never a dash (AGENTS.md section 14).
 *
 * @param count A non negative whole number.
 */
export function formatCount(count: number): string {
  return count < 10_000 ? formatCountFull(count) : compact(count);
}

/**
 * The English name of an ISO 639-1 language code, for example `French` for
 * `fr` (spec 0006, AC-5).
 *
 * Falls back to the raw code when the runtime's ICU data does not know it,
 * because a code the reader can look up is better than a made up name.
 */
export function languageName(code: string): string {
  try {
    const name = new Intl.DisplayNames(["en"], { type: "language" }).of(code);
    return name && name !== code ? name : code;
  } catch {
    return code;
  }
}

const USD_COMPACT_FORMAT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  // Explicit, because Node 22's ICU floors a currency at one decimal under
  // a maximum of 1 and prints `$165.0M`; Node 24 already drops it.
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/**
 * A budget or revenue in US dollars, compact with at most one decimal, for
 * example `$165M` or `$1.5B` (spec 0022, AC-16). TMDB reports both in US
 * dollars; a 0 never reaches here, because the normalizer turns it to null.
 */
export function formatUsdCompact(amount: number): string {
  return USD_COMPACT_FORMAT.format(amount);
}

/** Whitespace and punctuation left dangling where a sentence was cut. */
const TRAILING_CUT = /[\s.,;:!?\-–—]+$/;

/**
 * Shortens text to at most `max` characters, ellipsis included, cutting at a
 * word boundary (spec 0006, AC-12, the meta description).
 *
 * Text that already fits is returned unchanged. Otherwise the cut is at the
 * last whitespace inside the first `max - 1` characters, with trailing
 * punctuation trimmed, then `…`. A single unbroken run of characters is cut
 * hard at `max - 1`, which is the only way to honour the limit.
 */
export function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max - 1);
  const lastSpace = head.search(/\s\S*$/);
  const cut = lastSpace > 0 ? head.slice(0, lastSpace) : head;
  return `${cut.replace(TRAILING_CUT, "") || cut}…`;
}

/**
 * What every rating surface says when no eligible rating exists, never a
 * zero (AGENTS.md section 9). One constant, so the formatters below and the
 * detail page's stat strip can never word it differently.
 */
export const NOT_RATED = "Not rated";

/**
 * A personal score as the badge shows it: "Not rated" for none, an integer
 * with no decimal (`8`, never `8.0`), a calculated average to one decimal
 * (AGENTS.md section 9, spec 0007 AC-10).
 *
 * Shared by the app's score ring on cards and the title pages, so the two can
 * never format the same score differently.
 *
 * @param value The score, or null when there is none.
 */
export function formatPersonalScore(value: number | null): string {
  if (value === null) return NOT_RATED;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * A calculated season or show rating as every surface shows it: always one
 * decimal (`7.0`, not `7`), or "Not rated" (`AGENTS.md` section 9, spec 0012
 * AC-3). An explicit score keeps `formatPersonalScore`, because padding a
 * user's own `8` would imply a precision they did not give.
 *
 * Rounds half up. The tiny tolerance restores ties that binary floating point
 * lands just below, so an exact average of `8.05` reads `8.1` as a person
 * working it out by hand expects, not `8.0`.
 *
 * @param value The unrounded mean, or null when nothing is rated.
 */
export function formatCalculatedRating(value: number | null): string {
  if (value === null) return NOT_RATED;
  return (Math.round(value * 10 + 1e-9) / 10).toFixed(1);
}

/**
 * The years a show aired, for the show hero (spec 0009, AC-4).
 *
 * Derived from TMDB's own facts without a clock, so the text never depends on
 * when or where the page renders. `Ended` and `Canceled` close the span;
 * anything else with a last air year has something aired and is still open
 * (`–present`); with no last air year nothing has aired and only the first
 * year shows. The statuses are compared exactly, TMDB's wording verbatim.
 *
 * @returns The span, or null when TMDB has no first air year.
 */
export function formatAirSpan({
  firstAirYear,
  lastAirYear,
  status,
}: {
  firstAirYear: number | null;
  lastAirYear: number | null;
  status: string;
}): string | null {
  if (firstAirYear === null) return null;
  if (lastAirYear === null) return String(firstAirYear);
  if (status === "Ended" || status === "Canceled") {
    return lastAirYear === firstAirYear
      ? String(firstAirYear)
      : `${firstAirYear}–${lastAirYear}`;
  }
  return `${firstAirYear}–present`;
}

/**
 * A season's episode count as a card and the season header state it
 * (spec 0009, AC-7). Zero is said in words, because TMDB listing no episodes
 * yet is not the same as a season of none.
 */
export function formatEpisodeCount(count: number): string {
  if (count === 0) return "No episodes listed yet";
  return `${count} ${count === 1 ? "episode" : "episodes"}`;
}

/**
 * A season's year and episode count, as a season card and the season header
 * show them (spec 0009, AC-7, AC-9). The year is the leading four characters
 * of TMDB's date, never a `Date` parse, for the reason `yearFromDate` gives in
 * the TMDB module; a season with no date leaves the year out.
 *
 * @returns The parts to join with the meta line's ` · ` separator.
 */
export function seasonMetaParts(
  airDate: string | null,
  episodeCount: number,
): string[] {
  const year = airDate && /^\d{4}/.test(airDate) ? airDate.slice(0, 4) : null;
  return [year, formatEpisodeCount(episodeCount)].filter(
    (part): part is string => part !== null,
  );
}

const TMDB_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const AIR_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * A TMDB air date as `Mar 3, 2013` (spec 0009, AC-10).
 *
 * TMDB gives a calendar date with no time or zone. It is read and formatted in
 * UTC, so the day printed is the day TMDB wrote whatever timezone the server
 * runs in; a local parse would print the day before west of UTC. Nothing is
 * compared with today: whether it has aired belongs to features 12 and 14.
 *
 * @returns The formatted date, or null for a missing or malformed value.
 */
export function formatAirDate(date: string | null): string | null {
  const utc = parseTmdbDate(date);
  return utc === null ? null : AIR_DATE_FORMAT.format(utc);
}

const MONTH_YEAR_FORMAT = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * The month a game was started or finished, as its library card prints it:
 * `Oct 2026` (spec 0027, AC-9). The UTC calendar month, formatted on the
 * server, so the server and the browser never disagree; near midnight it can
 * be a month off for someone far from UTC, an accepted tradeoff.
 *
 * @param iso A Postgres `timestamptz` as PostgREST returns it.
 * @returns The month and year, or null for a value that is not a date.
 */
export function formatMonthYear(iso: string): string | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : MONTH_YEAR_FORMAT.format(date);
}

/**
 * A TMDB date as every card pill prints it: `06.12.2026`, day, month and
 * year as digits, the year always shown (owner's choice, 2026-11-30;
 * replacing spec 0014 AC-5's `Dec 25` and `Feb 3, 2027`). Built by hand
 * rather than through `Intl`, whose output differs between Node versions,
 * and read in UTC, the same day `airStatus` uses, so a pill and the rule
 * that chose its episode never disagree (AGENTS.md section 9). The spoken
 * label keeps `formatAirDate`'s words.
 *
 * @param date TMDB's date, unchanged.
 * @returns The formatted date, or null for a missing or malformed value.
 */
export function formatShortDate(date: string | null): string | null {
  const utc = parseTmdbDate(date);
  if (utc === null) return null;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(utc.getUTCDate())}.${pad(utc.getUTCMonth() + 1)}.${utc.getUTCFullYear()}`;
}

/**
 * A movie's release date on an Upcoming card, formatted on the server beside
 * the `today` that decided it (spec 0020, AC-13), or null for Date TBA.
 */
export type ReleaseDate = { shortDate: string; fullDate: string } | null;

/**
 * A movie's Upcoming release date in both pill forms (spec 0020, AC-13). The
 * library Upcoming card and the catalog cards both format through it
 * (prompts/catalog-card-status.md at v0.0.105), so the two pills never disagree.
 *
 * Governed by AGENTS.md section 9, air dates are UTC days.
 *
 * @param releaseDate A date `upcomingReleaseDate` returned, or null.
 * @returns Both forms, or null for Date TBA.
 */
export function formatReleaseDate(releaseDate: string | null): ReleaseDate {
  if (releaseDate === null) return null;
  const fullDate = formatAirDate(releaseDate) ?? releaseDate;
  return {
    fullDate,
    shortDate: formatShortDate(releaseDate) ?? fullDate,
  };
}

/**
 * A TMDB calendar date as a UTC midnight `Date`, or null when it is missing,
 * not `YYYY-MM-DD`, or not a real day.
 *
 * The one strict parse behind every air date, so the date a row prints and
 * the date `lib/tv/air-status.ts` compares can never disagree (spec 0011,
 * AC-3).
 */
export function parseTmdbDate(date: string | null): Date | null {
  const match = date === null ? null : TMDB_DATE.exec(date);
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  // `Date.UTC` reads years 0 to 99 as 1900 to 1999; `setUTCFullYear` does not.
  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, day);
  // A value like 2013-02-30 rolls over; that is not the date TMDB wrote.
  if (utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return null;
  return utc;
}

/** Fixed English month names, so no `Intl` output differs by Node version. */
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * A game's release on one platform at the precision IGDB states (spec 0031,
 * AC-10): `Mar 20, 2020`, `Mar 2020`, `Q1 2027`, `2027`, or `TBA` when IGDB
 * itself says TBD. Built from the `YYYY-MM-DD` parts by hand, with no `Intl`,
 * so CI (Node 22) and local (Node 24) print the same text.
 */
export function formatGameReleaseDate(release: GameReleaseDate): string {
  switch (release.precision) {
    case "tba":
      return "TBA";
    case "quarter":
      return `Q${release.quarter} ${release.year}`;
    default: {
      const [year, month, day] = release.date.split("-").map(Number);
      const monthName = SHORT_MONTHS[month - 1];
      if (release.precision === "year") return String(year);
      if (release.precision === "month") return `${monthName} ${year}`;
      return `${monthName} ${day}, ${year}`;
    }
  }
}
