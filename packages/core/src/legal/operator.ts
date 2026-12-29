/**
 * Every operator fact the Privacy Policy and Terms of Service state, in one
 * place (spec 0017, AC-10).
 *
 * Pure on purpose, with no `server-only`, so tests import it directly. Neither
 * page may hardcode one of these values: a change of contact address or a new
 * processor is one edit here, and the pages follow.
 *
 * The pages describe only what the code does (spec 0017, Key invariants). A
 * change that adds a processor, an email provider or analytics updates
 * `PROCESSORS`, the policy text and `LEGAL_LAST_UPDATED` in the same PR.
 */

/**
 * The person who runs BeStats and is its data controller, named by handle.
 * The pages always link it to `OPERATOR_GITHUB_URL`, the public profile that
 * carries the full name, so the handle is never shown on its own.
 */
export const OPERATOR_HANDLE = "kris1027";

/** The operator's GitHub profile, where every mention of the handle links. */
export const OPERATOR_GITHUB_URL = "https://github.com/kris1027";

/**
 * The service's name, which the copyright notice and the web's tab titles and
 * share cards all print (`SITE_NAME` in `apps/server/lib/seo/metadata.ts`), so
 * the two never spell it differently.
 */
export const SERVICE_NAME = "BeStats";

/**
 * The copyright notice, with no year on purpose (spec 0017, AC-4): the pages
 * are prerendered and never read the clock, so a year would go stale. The web
 * footer shows it apart from the credit (prompts/web-footer-refresh.md).
 */
export const COPYRIGHT_LINE = `© ${SERVICE_NAME}`;

/**
 * The words right before the handle, which always links to
 * `OPERATOR_GITHUB_URL`. The web footer shows them on their own
 * (prompts/web-footer-refresh.md).
 */
export const CREDIT_PREFIX = "Crafted with love by";

/**
 * The words before the handle in the app's About credit line
 * (prompts/mobile-look-account.md at v0.0.105, decision 9), built from the two
 * parts above so the web and the app cannot word them differently.
 */
export const CREDIT_LINE_PREFIX = `${COPYRIGHT_LINE} · ${CREDIT_PREFIX}`;

/** Where rights requests, deletion requests and complaints go. */
export const CONTACT_EMAIL = "kris1027.dev@gmail.com";

/** The operator's country, which sets the governing law and the authority. */
export const OPERATOR_COUNTRY = "Poland";

/** The Polish data protection authority, which follows from the country. */
export const SUPERVISORY_AUTHORITY = {
  name: "President of the Personal Data Protection Office (UODO)",
  address: "ul. Stawki 2, 00-193 Warsaw, Poland",
  url: "https://uodo.gov.pl",
} as const;

/** BeStats is not for anyone younger than this. */
export const MINIMUM_AGE = 16;

/**
 * The date both pages show as `Last updated`, as `YYYY-MM-DD`. Bump it by hand
 * whenever the text changes materially. Pages format it in UTC and never read
 * the clock (spec 0017, AC-7).
 */
export const LEGAL_LAST_UPDATED = "2026-12-29";

/**
 * Where the production Supabase project stores your data, read from
 * `supabase projects list` (spec 0018, AC-23). A region can't change after a
 * project is created, so this moves only with a new project, and the EU test
 * beside it fails if that project ever leaves the EU. The app's functions run
 * elsewhere, where `HOSTING_PROVIDER` says (scope M4).
 */
export const SUPABASE_REGION = {
  code: "eu-central-1",
  name: "Frankfurt, Germany",
} as const;

/**
 * The credit TMDB's watch provider data asks for, shown under every Where to
 * watch section (spec 0022, AC-12). One home, like `TMDB_ATTRIBUTION`, so the
 * wording cannot drift between the movie and show pages.
 */
export const JUSTWATCH_ATTRIBUTION = "Availability data from JustWatch";

/**
 * TMDB's own site, where the footer logo, the privacy policy and TMDB's
 * processor entry link. One home, like `JUSTWATCH_ATTRIBUTION`, so the link
 * cannot drift between the places that name TMDB. It lives here rather than in
 * `lib/tmdb` because that entry point is server only and the footer test and
 * the legal pages render in jsdom.
 */
export const TMDB_HOME_URL = "https://www.themoviedb.org";

/**
 * IGDB's own site, linked where `/privacy` says game covers load from IGDB's
 * image service (spec 0025) and from the footer's IGDB credit (spec 0032,
 * AC-8). One home, like `TMDB_HOME_URL`. IGDB is not a processor: the server
 * sends it no user data; the app loads covers straight from IGDB's image
 * service.
 */
export const IGDB_HOME_URL = "https://www.igdb.com";

/**
 * The legal pages' paths on the deployment. The phone app's About links to
 * them on the same origin as `/api/v1`, since the three pages and the API ship
 * as one deployment (prompts/mobile-about-legal-links.md at v0.0.105; spec 0038).
 */
export const PRIVACY_PATH = "/privacy";

/** See `PRIVACY_PATH`. */
export const TERMS_PATH = "/terms";

/**
 * The legal pages' link labels, shared by the web footer and the app's About
 * so the two cannot name the pages apart (apps/mobile/AGENTS.md: copy comes
 * from core).
 */
export const PRIVACY_LABEL = "Privacy Policy";

/** See `PRIVACY_LABEL`. */
export const TERMS_LABEL = "Terms of Service";

/**
 * The credit IGDB's terms ask for, shown in the footer on every route and on
 * `/terms` (spec 0032, AC-8, AC-9). IGDB's FAQ asks for "fair attribution,
 * i.e. attribution that is visible to your users and located in a static
 * location", and the Twitch Developer Services Agreement (last modified
 * 2023-11-01) for "a clear path to the source", which the footer link is.
 * Both read on 2026-10-26 (spec 0032, rationale, *IGDB terms check*). It
 * lives here, not in `lib/igdb`, because that entry point is server only and
 * its export surface is locked.
 */
export const IGDB_ATTRIBUTION = "Game data and images from IGDB.com";

/** Days within which an account deletion request is completed. */
export const DELETION_DAYS = 30;

/**
 * Months within which a message someone sent, a report included, is deleted
 * once it is settled (spec 0047, AC-18). The operator's own commitment, kept by
 * hand in the mailbox.
 */
export const MESSAGE_RETENTION_MONTHS = 12;

/** How soon a GDPR rights request is answered (GDPR Art. 12(3)). */
export const RIGHTS_RESPONSE = "one month";

/** Days within which a complaint about the service is answered. */
export const COMPLAINT_RESPONSE_DAYS = 14;

/**
 * Days within which a reported username is looked at and, when it breaks the
 * Terms, reset (spec 0043, AC-14). The operator's own commitment, in the same
 * shape as `COMPLAINT_RESPONSE_DAYS`, so `/terms` states it from here.
 */
export const USERNAME_REPORT_DAYS = 7;

/**
 * A service provider that processes personal data on the operator's behalf.
 * `transfer`, when set, is what "Transfers outside the EEA" says about it, so
 * the company's country lives beside its other facts and not in page text.
 */
export type Processor = {
  name: string;
  purpose: string;
  url: string;
  transfer?: string;
};

/**
 * The one host that serves the app's API and the three web pages (scope M4).
 * Its name and where its functions run are legal facts: its transfer line and
 * `/privacy`'s "Transfers outside the EEA" both read them here, so the two
 * never drift (root AGENTS.md, Commands and repo facts). Netlify's Free plan
 * can't choose a region, hence Ohio.
 */
export const HOSTING_PROVIDER = {
  name: "Netlify",
  functionLocation: "Ohio, United States",
} as const;

/**
 * Only the processors live today. Production sends no email (spec 0018), so
 * neither Google nor an email provider is listed; both join with the deferred
 * email delivery and Google sign in work, in the PR that turns them on.
 * YouTube joined with the title page trailers (spec 0022, AC-19): its player
 * loads only after you press Trailer. TMDB joined when images moved off the
 * host's optimizer onto TMDB's own CDN (prompts/tmdb-image-loader.md at v0.0.105).
 * Expo joined with EAS Update in the phone app (spec 0033, AC-15): every store
 * build asks Expo's update service for a newer bundle when it starts. Its
 * transfer line claims no contract clauses, since none was checked
 * (prompts/mobile-release-prep.md at v0.0.105, decision 5). Netlify became the only host
 * in scope M4; its transfer line claims no contract clauses until the operator
 * has completed Netlify's DPA.
 */
export const PROCESSORS: readonly Processor[] = [
  {
    name: "Supabase",
    purpose: "Stores your account and tracking data and handles sign in.",
    url: "https://supabase.com",
    transfer:
      "Supabase is a United States company. Where its staff access your data for support and operations, that access is covered by the EU Standard Contractual Clauses.",
  },
  {
    name: HOSTING_PROVIDER.name,
    purpose:
      "Hosts the app's API and this information website, and keeps request logs.",
    url: "https://www.netlify.com",
    transfer: `${HOSTING_PROVIDER.name} is a United States company. The app's server functions run on its servers in ${HOSTING_PROVIDER.functionLocation}, so the requests you make there, with the account and tracking data they carry, are processed in the United States.`,
  },
  {
    name: "TMDB",
    purpose:
      "Delivers posters, photos and other catalog images straight to the app, which shares your IP address with it.",
    url: TMDB_HOME_URL,
    transfer:
      "TMDB is a United States company. The images the app loads from it come from its content delivery network, which may serve them from outside the EEA.",
  },
  {
    name: "YouTube",
    purpose:
      "Plays a title's trailer, only after you press Trailer on its page in the app.",
    url: "https://www.youtube.com",
  },
  {
    name: "Expo",
    purpose:
      "Delivers updates to the BeStats app, which checks for them when it starts and shares your IP address, device details and a random install ID with it.",
    url: "https://expo.dev",
    transfer:
      "Expo is a United States company. The update checks the app makes reach its update service, which may serve them from outside the EEA.",
  },
];
