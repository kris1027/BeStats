import { z } from "zod";

import { usernameSchema } from "../../auth/username";
import type { FollowError } from "../../people/follow";
import { V1_PAGE_SIZE, v1CatalogTypeSchema } from "./browse";
import type { V1ErrorCode } from "./errors";
import { v1LibraryQuerySchema } from "./library";
import { v1VisibilitySchema } from "./profile";
import { showPlaceSchema } from "./titles";

/**
 * The contracts of `/api/v1` for profiles as others see them (specs 0045 and
 * 0044). No time or date about a person ever joins them (AGENTS.md section 7);
 * the only dates here are the catalog's.
 */

/** A count can be zero, but a missing one is an error, never a guessed zero. */
export const v1CountSchema = z.number().int().nonnegative();

/**
 * The six counts of a full profile, by the rules of AGENTS.md section 9 as
 * `get_profile` counts them: approved follows only, specials left out of the
 * episodes, untracked shows' episodes included.
 */
export const v1ProfileCountsSchema = z.object({
  followerCount: v1CountSchema,
  followingCount: v1CountSchema,
  moviesWatched: v1CountSchema,
  episodesWatched: v1CountSchema,
  showsTracked: v1CountSchema,
  gamesFinished: v1CountSchema,
});

export type V1ProfileCounts = z.infer<typeof v1ProfileCountsSchema>;

/**
 * `GET /api/v1/me/profile/summary` (spec 0045, AC-10): the caller's own counts
 * for the card at the top of Account. The name and visibility stay on
 * `GET /me/profile`, so each value has one source.
 */
export const v1ProfileSummarySchema = v1ProfileCountsSchema;

export type V1ProfileSummary = z.infer<typeof v1ProfileSummarySchema>;

/**
 * `GET /api/v1/profiles/{username}`'s path. The segment is called `profile`
 * because Next.js wants one name for it across both profile routes. A name
 * that breaks the username rules is null rather than a failed parse: nobody
 * can have it, so the route answers the same 404 as for a name nobody has,
 * with no database call (spec 0044, AC-17).
 */
export const v1ProfileUsernameParamsSchema = z.object({
  profile: usernameSchema.nullable().catch(null),
});

/**
 * `GET /api/v1/profiles/{userId}/library`'s path. A malformed ID is a 400. The
 * ID grants nothing: the database checks the caller's access to it again
 * (AGENTS.md section 11).
 */
export const v1ProfileIdParamsSchema = z.object({ profile: z.guid() });

/** One person's follow of another, as its sender may know it (spec 0042). */
export const v1FollowStateSchema = z.enum(["none", "requested", "following"]);

const identity = { userId: z.guid(), username: z.string() };

/** What everyone who can find a profile sees of it (AGENTS.md section 7). */
const limitedFields = {
  ...identity,
  visibility: v1VisibilitySchema,
  followerCount: v1CountSchema,
  followingCount: v1CountSchema,
  myFollow: v1FollowStateSchema,
  theirFollow: v1FollowStateSchema,
};

const fullFields = { ...limitedFields, ...v1ProfileCountsSchema.shape };

/**
 * `GET /api/v1/profiles/{username}` (spec 0044, API surface): a person's
 * profile as the database lets this caller see it. Each view is its own member,
 * so a private profile's counts cannot be read by mistake: they are absent, not
 * null. Named apart from `v1ProfileSchema`, which is the caller's own settings.
 */
export const v1PersonProfileSchema = z.discriminatedUnion("access", [
  z.object({ access: z.literal("self"), ...fullFields }),
  z.object({ access: z.literal("full"), ...fullFields }),
  z.object({ access: z.literal("limited"), ...limitedFields }),
  z.object({ access: z.literal("blocked_by_you"), ...identity }),
]);

export type V1PersonProfile = z.infer<typeof v1PersonProfileSchema>;

/**
 * The library query, `/me/library`'s own fields, so a profile's pages are
 * asked for by the same type and route (spec 0044, API surface).
 */
export const v1ProfileLibraryQuerySchema = v1LibraryQuerySchema;

const missingCardSchema = z.object({ kind: z.literal("missing") });

const titleCard = { kind: z.literal("title"), name: z.string() };

const profileEntryBase = {
  id: z.number().int().positive(),
  /** The title's own route, as in `v1LibraryEntrySchema`. */
  path: z.string(),
  /**
   * The profile owner's score at full precision: a movie's or game's, or a
   * show's calculated rating. Null reads as no badge, never zero (AGENTS.md
   * section 9).
   */
  rating: z.number().min(1).max(10).nullable(),
};

/**
 * One title on a profile's library page. It has no `user` state and no
 * community rating, so a stranger's card can show neither by accident, and no
 * time from the owner's history (spec 0044, AC-7, AC-8). `card` is null when
 * the catalog read failed, as in `v1LibraryEntrySchema`.
 */
export const v1ProfileLibraryEntrySchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("movie"),
    ...profileEntryBase,
    card: z
      .union([
        z.object({
          ...titleCard,
          posterUrl: z.string().nullable(),
          releaseDate: z.string().nullable(),
        }),
        missingCardSchema,
      ])
      .nullable(),
  }),
  z.object({
    type: z.literal("tv"),
    ...profileEntryBase,
    card: z
      .union([
        z.object({
          ...titleCard,
          posterUrl: z.string().nullable(),
          place: showPlaceSchema,
        }),
        missingCardSchema,
      ])
      .nullable(),
  }),
  z.object({
    type: z.literal("game"),
    ...profileEntryBase,
    card: z
      .union([
        z.object({
          ...titleCard,
          coverUrl: z.string().nullable(),
          releaseDate: z.string().nullable(),
        }),
        missingCardSchema,
      ])
      .nullable(),
  }),
]);

export type V1ProfileLibraryEntry = z.infer<typeof v1ProfileLibraryEntrySchema>;

/** One page of a profile's library, with `v1LibrarySchema`'s own notes. */
export const v1ProfileLibrarySchema = z.object({
  type: v1CatalogTypeSchema,
  path: z.string(),
  page: z.number().int().min(1),
  pageSize: z.literal(V1_PAGE_SIZE),
  entries: z.array(v1ProfileLibraryEntrySchema),
  total: z.number().int().min(0),
  failedCount: z.number().int().min(0),
  capped: z.boolean(),
  nextPage: z.number().int().min(2).nullable(),
});

export type V1ProfileLibrary = z.infer<typeof v1ProfileLibrarySchema>;

/**
 * The path of every follow action (spec 0046, API surface). The ID only names
 * the other side of the caller's own relation; it grants nothing (AGENTS.md
 * section 11).
 */
export const v1FollowParamsSchema = z.object({ userId: z.guid() });

/**
 * `PUT /api/v1/me/following/{userId}`: what the database decided. It is never
 * worked out from a visibility the app saw earlier (spec 0046, AC-2).
 */
export const v1FollowOkSchema = z.object({
  ok: z.literal(true),
  follow: v1FollowStateSchema.exclude(["none"]),
});

/** Every other follow action: it holds, whether or not it changed anything. */
export const v1FollowActionOkSchema = z.object({ ok: z.literal(true) });

/**
 * How a refused follow action answers over HTTP (spec 0046, API surface). A
 * block, a missing account and an owner who has not chosen are one 404.
 */
export const FOLLOW_ERROR_TO_V1: Record<FollowError, V1ErrorCode> = {
  not_found: "not_found",
  profile_not_ready: "conflict",
  blocked_by_you: "conflict",
  follow_limit_reached: "rate_limited",
  request_gone: "not_found",
  unexpected: "internal",
};

/** People per page of the caller's own follow lists (spec 0046, AC-9). */
export const V1_PEOPLE_PAGE_SIZE = 50;

/**
 * The query of the four follow lists. It has no 500 page ceiling like
 * `v1PageQuerySchema`, which is the catalog's: a long follower list goes on.
 */
export const v1PeopleQuerySchema = z.object({
  page: z
    .string()
    .regex(/^[1-9]\d{0,6}$/)
    .default("1")
    .transform(Number),
});

/**
 * One page of the caller's followers, follows or requests (spec 0046, API
 * surface). Only who, never when, and never that a request was declined
 * (AGENTS.md section 7).
 */
export const v1PeoplePageSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.literal(V1_PEOPLE_PAGE_SIZE),
  people: z.array(z.object(identity)),
  total: v1CountSchema,
  nextPage: z.number().int().min(2).nullable(),
});

export type V1PeoplePage = z.infer<typeof v1PeoplePageSchema>;

export type V1ListedPerson = V1PeoplePage["people"][number];
