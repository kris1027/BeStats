import type { V1ProfileCounts } from "../api/v1/people";
import { formatCountFull } from "../format";
import { CONTACT_EMAIL } from "../legal/operator";

/**
 * Every message an auth surface can show, written once (spec 0005, AC-2, AC-5,
 * AC-7).
 *
 * The neutral wording is the whole point. Sign in must not distinguish a wrong
 * password from an address with no account, sign up must not distinguish a new
 * address from a taken one, and a reset request must read the same either way.
 * Those guarantees hold only if the copy lives in one place; the moment a form
 * writes its own string, the two branches drift and the difference becomes an
 * address lookup tool.
 *
 * Nothing here ever names an address or a field at fault.
 */
export const AUTH_OUTCOME = {
  /** Sign in failed. Covers a wrong password and an unknown address alike. */
  invalidCredentials: "invalid_credentials",
  /** The address exists but has never been confirmed. */
  emailNotConfirmed: "email_not_confirmed",
  /** Zod rejected the shape of the input before Supabase saw it. */
  invalidInput: "invalid_input",
  /** Shorter than the minimum length. */
  passwordTooShort: "password_too_short",
  /** Supabase's leaked password check refused it. */
  passwordBreached: "password_breached",
  /** A Supabase rate limit was reached. */
  rateLimited: "rate_limited",
  /** The link in the email is expired, already used, or malformed. */
  invalidLink: "invalid_link",
  /** A write was attempted with no valid session, or one that has expired. */
  sessionExpired: "session_expired",
  /** The current password given on the change password form was wrong. */
  wrongCurrentPassword: "wrong_current_password",
  /** Supabase, or the network to it, failed in a way we cannot classify. */
  unexpected: "unexpected",
  /**
   * Sign up met an address that already has an account, while email delivery
   * is off (spec 0018, AC-12). Only reachable with the flag off; with it on,
   * that case lands on `/check-email` like a new address does.
   */
  alreadyRegistered: "already_registered",
  /**
   * Sign up returned neither a session nor an error while email delivery is
   * off: the hosted project still asks for confirmation (spec 0018, AC-11).
   */
  signUpUnavailable: "sign_up_unavailable",
  /** An unconfirmed address signed in while no confirmation email can be sent. */
  accountNotReady: "account_not_ready",
  /** A resend or recovery email was asked for while none can be sent. */
  emailUnavailable: "email_unavailable",
  /**
   * The username is in use, in any case, or reserved
   * (prompts/account-username.md at v0.0.105). One outcome for both, so the reserved list
   * cannot be read off the form.
   */
  usernameTaken: "username_taken",
  /** The username was changed less than a week ago. */
  usernameLocked: "username_locked",
  /**
   * A visibility choice or prompt dismissal arrived before the account has a
   * username (spec 0043, AC-10, AC-11; the database's `BS007`).
   */
  usernameRequired: "username_required",
} as const;

export type AuthOutcome = (typeof AUTH_OUTCOME)[keyof typeof AUTH_OUTCOME];

/**
 * What `/sign-in` and `/sign-up` show instead of a form on a deployment with
 * no Supabase configuration, such as a deploy preview (spec 0018, AC-21). A
 * form there could only fail on submit, so the page says so up front.
 */
export const AUTH_UNCONFIGURED_MESSAGE =
  "Sign in isn't available on this deployment.";

/**
 * What every recovery surface says while production sends no email (spec
 * 0018, AC-13): `/forgot-password`, `/reset-password`, and the resend and
 * reset actions when posted to directly. Honest about the gap and names the
 * one way to get help, instead of a form that pretends to send something.
 */
export const RECOVERY_UNAVAILABLE_MESSAGE = `Password recovery by email isn't available yet. If you can't sign in, write to ${CONTACT_EMAIL} from the address on your account and we'll help.`;

/**
 * The copy shown for each outcome.
 *
 * `invalidCredentials` names neither the address nor which field was wrong, so
 * a stranger typing an address into the form learns nothing about whether it is
 * registered here. That is measurably worse for an honest person who mistyped,
 * and it is the price of not shipping a membership oracle (spec 0005,
 * Consequences).
 */
export const AUTH_MESSAGES: Record<AuthOutcome, string> = {
  [AUTH_OUTCOME.invalidCredentials]:
    "Those details did not match an account. Check them and try again.",
  [AUTH_OUTCOME.emailNotConfirmed]:
    "This address still needs confirming. Check your inbox for the link, or send yourself a new one.",
  [AUTH_OUTCOME.invalidInput]: "Check the highlighted fields and try again.",
  [AUTH_OUTCOME.passwordTooShort]: "Your password needs at least 8 characters.",
  [AUTH_OUTCOME.passwordBreached]:
    "This password has appeared in a known data breach, so it cannot be used here. Please choose a different one.",
  [AUTH_OUTCOME.rateLimited]:
    "You have reached the limit for now. Please wait a little and try again.",
  [AUTH_OUTCOME.invalidLink]:
    "That link has expired or has already been used. Please request a new one.",
  [AUTH_OUTCOME.sessionExpired]:
    "Your session has ended, so nothing was saved. Sign in again to continue.",
  [AUTH_OUTCOME.wrongCurrentPassword]: "Your current password is not correct.",
  [AUTH_OUTCOME.unexpected]:
    "Something went wrong on our side. Please try again.",
  [AUTH_OUTCOME.alreadyRegistered]:
    "An account with this email already exists.",
  [AUTH_OUTCOME.signUpUnavailable]:
    "Sign up is unavailable right now. Please try again later.",
  [AUTH_OUTCOME.accountNotReady]: `This account can't sign in yet. Write to ${CONTACT_EMAIL} for help.`,
  [AUTH_OUTCOME.emailUnavailable]: RECOVERY_UNAVAILABLE_MESSAGE,
  [AUTH_OUTCOME.usernameTaken]: "That username is taken.",
  [AUTH_OUTCOME.usernameLocked]: "You can change your username once a week.",
  [AUTH_OUTCOME.usernameRequired]: "Choose a username first.",
};

/**
 * The confirmation shown after a password reset request, whether or not the
 * address has an account (spec 0005, AC-7).
 *
 * Deliberately phrased as a conditional (`if ... you will`) rather than a claim
 * that a message was sent, because for an unknown address none was. It tells no
 * lie and still reveals nothing.
 */
export const RESET_REQUESTED_MESSAGE =
  "If that address has an account, a link to set a new password is on its way.";

/** The same neutrality for the resend control on the check email page. */
export const RESEND_REQUESTED_MESSAGE =
  "If that address needs confirming, a new link is on its way.";

/**
 * The confirmations `/sign-in` can show when another flow sends someone there
 * (spec 0005, AC-8).
 *
 * The query string carries only a key from this table and the page looks the
 * copy up, for the same reason `error` works that way: rendering the query
 * string itself would let anyone put arbitrary text on the sign in page.
 */
export const SIGN_IN_NOTICE = {
  passwordReset: "password-reset",
} as const;

export type SignInNotice = (typeof SIGN_IN_NOTICE)[keyof typeof SIGN_IN_NOTICE];

export const SIGN_IN_NOTICES: Record<SignInNotice, string> = {
  [SIGN_IN_NOTICE.passwordReset]:
    "Your new password is saved and every session has been signed out. Sign in with your new password.",
};

/**
 * The sign in notice for an untrusted `?notice=` value, or `null`.
 *
 * Both apps read the same query value, so the lookup lives here once
 * (packages/core/AGENTS.md, one rule in one package). It accepts own keys
 * only: an `in` check would also accept inherited names such as `toString`
 * and put a function where copy belongs (AGENTS.md section 11, validate
 * input).
 */
export function signInNoticeCopy(code: unknown): string | null {
  return typeof code === "string" && Object.hasOwn(SIGN_IN_NOTICES, code)
    ? SIGN_IN_NOTICES[code as SignInNotice]
    : null;
}

/** Looks up the copy for an outcome. */
export function authMessage(outcome: AuthOutcome): string {
  return AUTH_MESSAGES[outcome];
}

/**
 * What `/account` shows when sign up created the account but lost its
 * username to someone who claimed it a moment earlier
 * (prompts/account-username.md at v0.0.105, Q16), or could not save the
 * visibility choice (spec 0043, AC-2). Looked up by key from the query string,
 * like `SIGN_IN_NOTICES`, so the URL can never put its own text on the page.
 */
export const ACCOUNT_NOTICE = {
  usernameTaken: "username-taken",
  /**
   * Sign up created the account and claimed the name, but the visibility
   * choice did not save (spec 0043, AC-2). The account stays private.
   */
  visibilityNotSaved: "visibility-not-saved",
} as const;

export type AccountNotice =
  (typeof ACCOUNT_NOTICE)[keyof typeof ACCOUNT_NOTICE];

export const ACCOUNT_NOTICES: Record<AccountNotice, string> = {
  [ACCOUNT_NOTICE.usernameTaken]:
    "Your account is ready, but that username was just taken. Choose another.",
  [ACCOUNT_NOTICE.visibilityNotSaved]:
    "We couldn't save your profile choice. Choose it below.",
};

/**
 * Every word about profile visibility, shared by the sign up form, the one
 * time sheet and Account (spec 0043, Screens and copy), so the three can never
 * describe Public or Private differently. The facts are fixed by AGENTS.md
 * section 7: public shows counts, ratings and library pages to anyone signed
 * in who types the exact username; private shows them to approved followers;
 * everyone else sees the username and follow counts; never a time or date.
 */
export const VISIBILITY_COPY = {
  sectionTitle: "Profile visibility",
  publicLabel: "Public",
  privateLabel: "Private",
  publicHint:
    "Anyone signed in to BeStats who types your exact username can see your counts, ratings and library pages.",
  privateHint:
    "Only people you approve see them. Everyone else sees just your username and follower counts.",
  never: "Never a watch date or time. Change it any time in Account.",
  switchRules:
    "Going private keeps your followers. Going public approves waiting requests.",
  notChosen: "Not chosen yet. Nobody can find your profile.",
  sheetTitle: "Choose who sees your profile",
  sheetBody: "BeStats now has profiles. Yours stays hidden until you choose.",
  policyLine: "We updated our Privacy Policy and Terms for profiles.",
  makePublic: "Make my profile public",
  keepPrivate: "Keep it private",
  notNow: "Not now",
  saving: "Saving",
  dismissFailed: "Couldn't save that. We'll ask again next time.",
} as const;

/** One visibility choice with every word the app says about it. */
export type VisibilityOption = {
  value: "public" | "private";
  /** The segment's label. */
  label: string;
  /** What this choice shows, and to whom. */
  hint: string;
  /** The equal button that makes this the first choice. */
  choose: string;
};

const VISIBILITY_OPTION_BY_VALUE: Record<
  VisibilityOption["value"],
  VisibilityOption
> = {
  public: {
    value: "public",
    label: VISIBILITY_COPY.publicLabel,
    hint: VISIBILITY_COPY.publicHint,
    choose: VISIBILITY_COPY.makePublic,
  },
  private: {
    value: "private",
    label: VISIBILITY_COPY.privateLabel,
    hint: VISIBILITY_COPY.privateHint,
    choose: VISIBILITY_COPY.keepPrivate,
  },
};

/**
 * The two visibility choices in the order every screen draws them, Public
 * first, as one list the sign up form, the sheet and both Account forms map
 * over (spec 0043, Screens and copy), so no screen picks its words by
 * branching on the value. The facts each hint states are AGENTS.md section 7.
 */
export const VISIBILITY_OPTIONS = [
  VISIBILITY_OPTION_BY_VALUE.public,
  VISIBILITY_OPTION_BY_VALUE.private,
] as const;

/**
 * The option for a stored value, so a screen that names the current choice
 * (Account's announcement, sign up's hint) reads it from the same list
 * (AGENTS.md section 7).
 */
export function visibilityOption(
  value: VisibilityOption["value"],
): VisibilityOption {
  return VISIBILITY_OPTION_BY_VALUE[value];
}

/**
 * The Account screen's own lines, written once so `/account`, sign up and the
 * app's Account tab say the same thing (apps/mobile/AGENTS.md, copy comes from
 * core; AGENTS.md section 3, real copy only).
 */
export const ACCOUNT_COPY = {
  signedOutTitle: "You're not signed in",
  signedOutTrack: "Sign in to track what you watch and play.",
  signedOutManage: "Sign in to manage your account.",
  createAccount: "Create an account",
  signInInstead: "Sign in instead",
  loadFailed: "We couldn't load your account",
  chooseUsername: "Choose a username. You can change it once a week.",
  saveUsername: "Save username",
  /** Followed by the local date and time the weekly lock ends, then ".". */
  usernameUnlocksOn: "You can change it again on",
} as const;

/**
 * The words of the profile card and, later, a profile page (spec 0045). The
 * visible labels are one word each because four cells share a row; the spoken
 * sentence (`profileCardSummary`) says what each count means in full.
 */
export const PROFILE_CARD_COPY = {
  notShared: "Not shared yet",
  loading: "Loading counts",
  failed: "Couldn't load your counts",
  empty: "Mark what you watch and play to fill this in",
  followers: "Followers",
  following: "Following",
  movies: "Movies",
  episodes: "Episodes",
  shows: "Shows",
  games: "Games",
} as const;

/**
 * The badge's words (spec 0045, AC-3). A stored `private` that nobody chose is
 * "Not shared yet", since such a profile cannot be found at all (AGENTS.md
 * section 7).
 */
export function profileBadge(profile: {
  visibility: VisibilityOption["value"];
  visibilityChosen: boolean;
}): string {
  return profile.visibilityChosen
    ? visibilityOption(profile.visibility).label
    : PROFILE_CARD_COPY.notShared;
}

/** What a profile's counts are doing: on their way, refused, or here. */
export type ProfileCountsState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; counts: V1ProfileCounts };

/** Each count's spoken noun, one and many, in the order the card shows them. */
const SPOKEN_COUNTS: readonly [
  key: keyof V1ProfileCounts,
  one: string,
  many: string,
][] = [
  ["followerCount", "follower", "followers"],
  ["followingCount", "following", "following"],
  ["moviesWatched", "movie watched", "movies watched"],
  ["episodesWatched", "episode watched", "episodes watched"],
  ["showsTracked", "show tracked", "shows tracked"],
  ["gamesFinished", "game finished", "games finished"],
];

/**
 * The card as one sentence for a screen reader (spec 0045, AC-9), so it is
 * heard once instead of as eight stops. Counts are read whole, never compact,
 * and a refused read says so rather than reading zeros (AGENTS.md section 11).
 */
export function profileCardSummary(card: {
  username: string;
  badge: string;
  state: ProfileCountsState;
}): string {
  const { state } = card;
  const rest =
    state.kind === "loading"
      ? [PROFILE_CARD_COPY.loading]
      : state.kind === "error"
        ? [PROFILE_CARD_COPY.failed]
        : SPOKEN_COUNTS.map(([key, one, many]) => {
            const value = state.counts[key];
            return `${formatCountFull(value)} ${value === 1 ? one : many}`;
          });
  return [card.username, card.badge, ...rest].join(", ");
}

/** Shown after a username is saved. */
export const USERNAME_UPDATED_MESSAGE = "Username updated.";

/** Shown when the name saved is the one already set; nothing changes. */
export const USERNAME_UNCHANGED_MESSAGE = "That's already your username.";

/**
 * The signed in line on the mobile home (prompts/mobile-tracer.md at v0.0.105, decision
 * 7). The address is the caller's own, read from their session, so naming it
 * leaks nothing (AGENTS.md section 11).
 */
export function signedInAs(email: string | undefined): string {
  return email ? `Signed in as ${email}` : "Signed in";
}

/**
 * The word you type to confirm account deletion, on `/account` and in the
 * app (spec 0033, child 0036; AC-12). Exact and case sensitive, so a stray
 * tap or autocorrect can never delete an account, and in core so both apps
 * and the route check the same word (AGENTS.md section 5).
 */
export const DELETE_ACCOUNT_CONFIRM_WORD = "DELETE";

/**
 * The copy of the Delete account section, written once so the web and the
 * app say the same thing (prompts/mobile-account-deletion.md at v0.0.105, decision 4).
 * The warning names what goes and that it cannot be undone, and the failure
 * says the account is still there, so nobody leaves believing a delete that
 * never happened (AGENTS.md section 11).
 */
export const DELETE_ACCOUNT_COPY = {
  heading: "Delete account",
  warning:
    "This deletes your account and everything in it: every watched mark, rating, tracked show, game and your username. It can't be undone.",
  confirmLabel: `Type ${DELETE_ACCOUNT_CONFIRM_WORD} to confirm`,
  button: "Delete my account",
  failed: "We couldn't delete your account. It's still here. Please try again.",
  deleted: "Your account was deleted.",
} as const;

/**
 * The heading and line at the top of each auth screen, the web's `AuthPanel`
 * and the app's auth modals alike (prompts/mobile-look-account.md at v0.0.105, decision
 * 6), so both apps greet you with the same words (AGENTS.md section 3, real
 * copy only). Forgot password's line is for a build that sends email; one
 * that does not shows `RECOVERY_UNAVAILABLE_MESSAGE` instead.
 */
export const AUTH_PANEL_COPY = {
  signIn: {
    title: "Welcome back",
    description: "Sign in to keep track of what you watch.",
  },
  signUp: {
    title: "Create an account",
    description: "Start keeping track of what you watch.",
  },
  forgotPassword: {
    title: "Forgot password",
    description:
      "Enter your address and we will send you a link to set a new password.",
  },
  resetPassword: {
    title: "Set a new password",
    description:
      "Choose a new password for your account. Saving it signs you out everywhere, then you sign in with the new one.",
  },
  checkEmail: {
    title: "Check your email",
    description:
      "If that address needed confirming, a link is on its way. Open it to finish setting up your account.",
  },
} as const;

/**
 * The change password section's words, on `/account` and on the app's
 * Change password screen (spec 0005, AC-16; prompts/mobile-look-account.md at v0.0.105,
 * decisions 2 and 6). The success line is said only once Supabase has
 * accepted the new password (AGENTS.md section 11).
 */
/**
 * The line the app adds under Forgot password's description: a reset link
 * opens the app only on the phone that asked (prompts/mobile-deep-links.md at v0.0.105,
 * decision 6), and the web has no such limit, so only the app shows it
 * (AGENTS.md section 5: copy lives in core).
 */
export const RESET_LINK_PHONE_NOTE = "Open it on this phone.";

export const CHANGE_PASSWORD_COPY = {
  heading: "Change password",
  description: "Your new password needs at least 8 characters.",
  currentLabel: "Current password",
  currentPlaceholder: "Enter your current password",
  newLabel: "New password",
  confirmLabel: "Confirm new password",
  confirmPlaceholder: "Type it again",
  button: "Change password",
  pending: "Saving…",
  changed: "Your password has been changed.",
} as const;
