import "server-only";
import {
  TRAILER_LIMIT,
  YOUTUBE_VIDEO_KEY,
} from "@bestats/core/catalog/trailer";
import {
  IGDB_ART_SIZE,
  IGDB_COVER_LADDER,
  IGDB_COVER_SIZE,
  IGDB_DATE_FORMAT,
  IGDB_HERO_COVER_SIZE,
  IGDB_IMAGE_BASE,
  IGDB_MAX_SCREENSHOTS,
  IGDB_VISIBLE_GAME_TYPES,
} from "@bestats/core/igdb/constants";
import type {
  Game,
  GameRef,
  GameReleaseDate,
  GameSummary,
  GameType,
  GameVideo,
  PlatformRelease,
} from "@bestats/core/igdb/types";
import { isCatalogVisible } from "./catalog-filter";
import {
  type GameDetailRecord,
  type GameSummaryRecord,
  involvedCompanySchema,
  refSchema,
  releaseDateSchema,
  videoSchema,
} from "./schemas";

/**
 * IGDB's shape to the app's shape (spec 0023, AC-15, AC-16).
 *
 * Missing stays missing: an absent cover, date, summary or rating becomes
 * `null`, and so does a rating or rating count of 0, which IGDB uses for "no
 * votes". Nothing here invents a value or reads the clock.
 */

/**
 * `{base}/t_cover_big_2x/{image_id}.jpg`, or null with no image id. The size is
 * the loader's ceiling (spec 0025, AC-12), never what every image loads.
 */
export function coverUrl(imageId: string | null | undefined): string | null {
  const id = imageId?.trim();
  return id ? `${IGDB_IMAGE_BASE}/${IGDB_COVER_SIZE}/${id}.jpg` : null;
}

/** The width past which an uploaded cover beats `t_cover_big_2x`. */
const COVER_CEILING_WIDTH =
  IGDB_COVER_LADDER[IGDB_COVER_LADDER.length - 1].width;

/**
 * The uploaded cover, only when IGDB says it is wider than the 528px
 * `t_cover_big_2x`; a smaller upload would come back smaller, since IGDB's
 * sized covers upscale it (prompts/detail-backdrop-hero-size.md at v0.0.105, decision 14).
 */
export function fullCoverUrl(
  cover: IgdbImage | null | undefined,
): string | null {
  const id = cover?.image_id?.trim();
  if (!id || !cover?.width || cover.width <= COVER_CEILING_WIDTH) return null;
  return `${IGDB_IMAGE_BASE}/${IGDB_HERO_COVER_SIZE}/${id}.jpg`;
}

/** A cover, artwork or screenshot as `schemas.ts` leaves it. */
type IgdbImage = {
  image_id?: string | null;
  width?: number | null;
  height?: number | null;
};

/** Artworks or screenshots as `schemas.ts` leaves them. */
type ImageList = readonly (IgdbImage | null | undefined)[] | null | undefined;

/**
 * The wide art of a game (spec 0028, AC-6): the sharpest of its artworks and
 * screenshots, built at `t_1080p`, the ceiling the loader steps down from.
 *
 * Sharpest is the width an image keeps in the 16:9 box the heroes and wide
 * cards draw it in, `min(width, height × 16/9)`: IGDB's larger sizes only
 * upscale, so a 1200px artwork or a 1920×620 strip is soft at full screen
 * while a true 1920×1080 screenshot is not (prompts/detail-backdrop-hero-size.md at v0.0.105,
 * decision 14). A tie goes to an artwork, then to the lowest `image_id`, since
 * IGDB promises no array order; with no sizes at all that is the old pick,
 * the lowest artwork, else the lowest screenshot.
 */
export function artUrl(record: {
  artworks?: ImageList;
  screenshots?: ImageList;
}): string | null {
  const candidates = [
    ...(record.artworks ?? []).map((image) => ({ image, isArtwork: true })),
    ...(record.screenshots ?? []).map((image) => ({ image, isArtwork: false })),
  ];
  let best: ArtCandidate | null = null;
  for (const { image, isArtwork } of candidates) {
    const id = image?.image_id?.trim();
    if (!image || !id) continue;
    const next = { id, score: boxWidth(image), isArtwork };
    if (best === null || isSharper(next, best)) best = next;
  }
  return best === null ? null : artImageUrl(best.id);
}

type ArtCandidate = { id: string; score: number; isArtwork: boolean };

/** Higher score, then artwork over screenshot, then the lower `image_id`. */
function isSharper(a: ArtCandidate, b: ArtCandidate): boolean {
  if (a.score !== b.score) return a.score > b.score;
  if (a.isArtwork !== b.isArtwork) return a.isArtwork;
  return a.id < b.id;
}

/** The width an image keeps in a 16:9 box, or 0 when its size is unknown. */
function boxWidth({ width, height }: IgdbImage): number {
  if (!width || !height) return 0;
  return Math.min(width, (height * 16) / 9);
}

/**
 * A game page's screenshots (spec 0031, AC-6): deduplicated by `image_id`,
 * ordered by it ascending, then capped at 12, each built at `t_1080p`. The
 * order is stable rather than hand picked, the rule `artUrl` follows.
 */
export function screenshotUrls(images: ImageList): string[] {
  const unique = new Set<string>();
  for (const image of images ?? []) {
    const id = image?.image_id?.trim();
    if (id) unique.add(id);
  }
  return [...unique]
    .sort(compareStrings)
    .slice(0, IGDB_MAX_SCREENSHOTS)
    .map(artImageUrl);
}

/**
 * One wide image at `t_1080p`, the ceiling the loader steps down from, so the
 * backdrop and the screenshots can never drift to different sizes.
 */
function artImageUrl(imageId: string): string {
  return `${IGDB_IMAGE_BASE}/${IGDB_ART_SIZE}/${imageId}.jpg`;
}

/**
 * Plain code unit order, not `localeCompare`: the screenshot ids and the
 * release date tie break must sort the same on every server, whatever its ICU.
 */
function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The UTC calendar day and year of a unix seconds timestamp. IGDB's earliest
 * date can be a placeholder (a year or a quarter); that inaccuracy is accepted
 * rather than modelled (AC-15).
 */
export function releaseDay(unixSeconds: number | null | undefined): {
  releaseDate: string | null;
  releaseYear: number | null;
} {
  if (typeof unixSeconds !== "number" || !Number.isFinite(unixSeconds)) {
    return { releaseDate: null, releaseYear: null };
  }
  const date = new Date(unixSeconds * 1000);
  if (Number.isNaN(date.getTime())) {
    return { releaseDate: null, releaseYear: null };
  }
  return {
    releaseDate: date.toISOString().slice(0, 10),
    releaseYear: date.getUTCFullYear(),
  };
}

function positiveOrNull(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function textOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** `rating / 10` at full precision; rounding is the page's job. */
function communityRating(rating: number | null | undefined): number | null {
  const value = positiveOrNull(rating);
  return value === null ? null : value / 10;
}

function gameTypeOf(id: number | null | undefined): GameType | null {
  if (id === null || id === undefined) return null;
  return (IGDB_VISIBLE_GAME_TYPES as Record<number, GameType>)[id] ?? "other";
}

/** Expanded `{ id, name }` entries with a name; the rest are dropped. */
function refs(values: readonly unknown[] | null | undefined): GameRef[] {
  const found: GameRef[] = [];
  for (const value of values ?? []) {
    const parsed = refSchema.safeParse(value);
    if (parsed.success) found.push(parsed.data);
  }
  return found;
}

/** Positive integer ids, from either bare ids or expanded objects. */
function ids(values: readonly unknown[] | null | undefined): number[] {
  const found: number[] = [];
  for (const value of values ?? []) {
    const id =
      typeof value === "object" && value !== null && "id" in value
        ? (value as { id: unknown }).id
        : value;
    if (typeof id === "number" && Number.isSafeInteger(id) && id > 0) {
      found.push(id);
    }
  }
  return found;
}

/**
 * The trailers a game page offers (prompts/more-trailers.md, decision 3,
 * replacing spec 0031 AC-4's single pick): the videos whose name says
 * `trailer` and not `gameplay` (in any case) and whose id is a safe YouTube
 * id, by IGDB id ascending, since IGDB promises no array order; each key
 * once, at most `TRAILER_LIMIT`. A gameplay trailer is left out on purpose:
 * it shows play, not the game's pitch. The head is the trailer the page
 * offered before. The key check is AGENTS.md section 11 (validate what a
 * page links to); the order is AGENTS.md section 12 (handle the catalog's
 * shape, never assume it).
 */
export function pickGameTrailers(
  values: readonly unknown[] | null | undefined,
): GameVideo[] {
  const found: { id: number; key: string; name: string }[] = [];
  for (const value of values ?? []) {
    const parsed = videoSchema.safeParse(value);
    if (!parsed.success) continue;
    const name = parsed.data.name?.trim() ?? "";
    const lower = name.toLowerCase();
    if (!lower.includes("trailer") || lower.includes("gameplay")) continue;
    const key = parsed.data.video_id.trim();
    if (!YOUTUBE_VIDEO_KEY.test(key)) continue;
    found.push({ id: parsed.data.id, key, name });
  }
  found.sort((a, b) => a.id - b.id);
  const picked: GameVideo[] = [];
  const seen = new Set<string>();
  for (const video of found) {
    if (picked.length === TRAILER_LIMIT) break;
    if (seen.has(video.key)) continue;
    seen.add(video.key);
    picked.push({ key: video.key, name: video.name });
  }
  return picked;
}

/**
 * The companies in one role, in IGDB's `involved_companies` order (spec
 * 0031, AC-5), deduplicated by company id, else by name ignoring case. A
 * company with no name is dropped; one flagged both ways is in both lists.
 */
export function companyNames(
  values: readonly unknown[] | null | undefined,
  role: "developer" | "publisher",
): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const value of values ?? []) {
    const parsed = involvedCompanySchema.safeParse(value);
    if (!parsed.success || parsed.data[role] !== true) continue;
    const name = parsed.data.company.name?.trim();
    if (!name) continue;
    const id = parsed.data.company.id;
    const key =
      typeof id === "number" ? `id:${id}` : `name:${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

/** `GameRef`s deduplicated by id, the first entry winning (AC-9). */
function uniqueRefs(values: GameRef[]): GameRef[] {
  const seen = new Set<number>();
  return values.filter((ref) => {
    if (seen.has(ref.id)) return false;
    seen.add(ref.id);
    return true;
  });
}

/** `similar_games` in IGDB's order, deduplicated, without the game itself. */
function similarIds(
  values: readonly unknown[] | null | undefined,
  gameId: number,
): number[] {
  return [...new Set(ids(values))].filter((id) => id !== gameId);
}

type DatedRelease = { timestamp: number; release: GameReleaseDate };

type DateFormat = (typeof IGDB_DATE_FORMAT)[keyof typeof IGDB_DATE_FORMAT];

/** IGDB's quarter formats as the quarter they name (AC-10). */
const QUARTER = { q1: 1, q2: 2, q3: 3, q4: 4 } as const;

/** The format an id names, or undefined for an id IGDB may add later. */
function dateFormat(formatId: number): DateFormat | undefined {
  return Object.hasOwn(IGDB_DATE_FORMAT, formatId)
    ? IGDB_DATE_FORMAT[formatId as keyof typeof IGDB_DATE_FORMAT]
    : undefined;
}

/**
 * One release date entry at IGDB's stated precision, or null when it cannot
 * be read (spec 0031, AC-10). An unknown or missing `date_format` drops the
 * entry rather than reading it as a full day; TBD is undated even with a
 * placeholder `date`. The year and month come from the UTC timestamp, the
 * quarter from `date_format`.
 */
function readRelease(
  formatId: number | null | undefined,
  date: number | null | undefined,
): DatedRelease | "tba" | null {
  if (formatId === null || formatId === undefined) return null;
  const format = dateFormat(formatId);
  if (format === undefined) return null;
  if (format === "tbd") return "tba";
  const { releaseDate, releaseYear } = releaseDay(date);
  if (
    releaseDate === null ||
    releaseYear === null ||
    typeof date !== "number"
  ) {
    return null;
  }
  if (format === "day" || format === "month" || format === "year") {
    return {
      timestamp: date,
      release: { precision: format, date: releaseDate },
    };
  }
  return {
    timestamp: date,
    release: {
      precision: "quarter",
      year: releaseYear,
      quarter: QUARTER[format],
    },
  };
}

/**
 * The earliest release per platform (spec 0031, AC-10), grouped by platform
 * id across every region. A platform with only TBD entries reads TBA, one
 * with no usable entry is left out. Sorted by timestamp, TBA last, ties by
 * platform name ignoring case.
 */
export function platformReleases(
  values: readonly unknown[] | null | undefined,
): PlatformRelease[] {
  const byPlatform = new Map<
    number,
    { platform: string; dated: DatedRelease | null; tba: boolean }
  >();
  for (const value of values ?? []) {
    const parsed = releaseDateSchema.safeParse(value);
    if (!parsed.success) continue;
    const platform = parsed.data.platform;
    const name = platform?.name?.trim();
    if (!platform || !name) continue;
    const read = readRelease(parsed.data.date_format, parsed.data.date);
    if (read === null) continue;
    const entry = byPlatform.get(platform.id) ?? {
      platform: name,
      dated: null,
      tba: false,
    };
    if (read === "tba") entry.tba = true;
    else if (entry.dated === null || read.timestamp < entry.dated.timestamp) {
      entry.dated = read;
    }
    byPlatform.set(platform.id, entry);
  }

  return [...byPlatform.entries()]
    .map(([platformId, entry]) => ({
      platformId,
      platform: entry.platform,
      timestamp: entry.dated?.timestamp ?? Number.POSITIVE_INFINITY,
      release: entry.dated?.release ?? ({ precision: "tba" } as const),
    }))
    .sort((a, b) => {
      if (a.timestamp !== b.timestamp) {
        return a.timestamp < b.timestamp ? -1 : 1;
      }
      return compareStrings(a.platform.toLowerCase(), b.platform.toLowerCase());
    })
    .map(({ platformId, platform, release }) => ({
      platformId,
      platform,
      release,
    }));
}

/** The catalog filter's verdict on a record read by id (AC-10). */
function isHidden(record: GameDetailRecord | GameSummaryRecord): boolean {
  return !isCatalogVisible({
    gameType: record.game_type ?? null,
    versionParent: record.version_parent ?? null,
    themeIds: ids(record.themes),
  });
}

/**
 * A `getGame` record as a `Game`. Platform, genre and theme names come from
 * IGDB's expansion here, and `hidden` from the catalog rule rather than a
 * refusal, so a reclassified game in a user's list stays visible (root
 * `AGENTS.md`, "Games": catalog filter).
 */
export function normalizeGame(record: GameDetailRecord): Game {
  const trailers = pickGameTrailers(record.videos);
  return {
    id: record.id,
    name: record.name,
    slug: textOrNull(record.slug),
    coverUrl: coverUrl(record.cover?.image_id),
    ...releaseDay(record.first_release_date),
    platforms: refs(record.platforms),
    genres: refs(record.genres),
    themes: refs(record.themes),
    summary: textOrNull(record.summary),
    gameType: gameTypeOf(record.game_type),
    communityRating: communityRating(record.rating),
    communityRatingCount: positiveOrNull(record.rating_count),
    hidden: isHidden(record),
    storyline: textOrNull(record.storyline),
    // From the full lists, never the capped 12 (spec 0031, AC-3).
    artUrl: artUrl(record),
    screenshotUrls: screenshotUrls(record.screenshots),
    trailer: trailers[0] ?? null,
    trailers,
    similarGameIds: similarIds(record.similar_games, record.id),
    developers: companyNames(record.involved_companies, "developer"),
    publishers: companyNames(record.involved_companies, "publisher"),
    gameModes: refs(record.game_modes),
    playerPerspectives: refs(record.player_perspectives),
    franchises: uniqueRefs([
      ...refs(record.franchise === undefined ? [] : [record.franchise]),
      ...refs(record.franchises),
    ]),
    series: refs(record.collections),
    gameEngines: refs(record.game_engines),
    platformReleases: platformReleases(record.release_dates),
  };
}

/**
 * A batch, search or discover record as a `GameSummary`. Genres and platforms
 * stay ids, because a card names them from the cached reference lists instead
 * of making every list read expand them.
 */
export function normalizeSummary(record: GameSummaryRecord): GameSummary {
  return {
    id: record.id,
    name: record.name,
    coverUrl: coverUrl(record.cover?.image_id),
    fullCoverUrl: fullCoverUrl(record.cover),
    artUrl: artUrl(record),
    ...releaseDay(record.first_release_date),
    communityRating: communityRating(record.rating),
    communityRatingCount: positiveOrNull(record.rating_count),
    genreIds: ids(record.genres),
    platformIds: ids(record.platforms),
    hidden: isHidden(record),
  };
}
