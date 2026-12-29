import {
  DELETION_DAYS,
  HOSTING_PROVIDER,
  IGDB_HOME_URL,
  MESSAGE_RETENTION_MONTHS,
  MINIMUM_AGE,
  OPERATOR_COUNTRY,
  PROCESSORS,
  RIGHTS_RESPONSE,
  SUPABASE_REGION,
  SUPERVISORY_AUTHORITY,
  TMDB_HOME_URL,
} from "@bestats/core/legal/operator";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ContactEmail,
  ExternalLink,
  LEGAL_LINK_CLASS,
  LegalDocument,
  LegalList,
  LegalSection,
  OperatorLink,
} from "@/components/legal/legal-document";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "How BeStats collects, uses and protects your data, and the rights you have over it.",
  path: "/privacy",
});

/**
 * `/privacy` (spec 0017, AC-6 to AC-8, AC-10 to AC-12).
 *
 * Fully static: it reads no request state and never the clock, so it is
 * prerendered whole. Every operator fact comes from
 * `packages/core/src/legal/operator.ts` (AGENTS.md, Commands and repo facts).
 * BeStats is an app with an information website (spec 0038, AC-10): the
 * text describes no web sign in or web cookies. It states only what the app
 * does today, from the spec's Privacy
 * Policy facts table; a change that adds a processor or a new kind of personal
 * data updates this page and `PROCESSORS` in the same PR.
 */
export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy Policy">
      <LegalSection title="Who runs BeStats">
        <p>
          BeStats is a free, non commercial personal project run by{" "}
          <OperatorLink /> in {OPERATOR_COUNTRY}. <OperatorLink /> is the data
          controller for the personal data described here, which this policy
          calls &ldquo;we&rdquo;. You can reach us at <ContactEmail />.
        </p>
      </LegalSection>

      <LegalSection title="What we collect">
        <LegalList>
          <li>
            <strong className="text-foreground">Account data:</strong> your
            email address, the username you choose, and your password, which
            Supabase Auth stores only as a hash. Your email and password are
            never shown to anyone. What other users can see of your username and
            profile is set out in{" "}
            <a
              href="#your-profile-and-other-users"
              className={LEGAL_LINK_CLASS}
            >
              Your profile and other users
            </a>
            .
          </li>
          <li>
            <strong className="text-foreground">Tracking data:</strong> your
            watchlist entries, the movies and episodes you mark watched with the
            dates you watched them, your 1 to 10 ratings, and the TV shows you
            track.
          </li>
          <li>
            <strong className="text-foreground">Social data:</strong> who you
            follow, the follow requests you send and receive, who you have
            blocked, and whether your profile is public or private. No date on
            any of it is shown to anyone.
          </li>
          <li>
            <strong className="text-foreground">Technical data:</strong> your IP
            address, your device and app version (or, on this website, your
            browser&rsquo;s user agent) and the request logs our hosting and
            sign in providers keep. The sign in events BeStats logs itself carry
            no email address, password or token.
          </li>
          <li>
            <strong className="text-foreground">Profile lookups:</strong> when
            you look someone up by username, we record that you did and when, to
            keep an hourly limit. We never record the name you looked up or who
            you found.
          </li>
          <li>
            <strong className="text-foreground">Messages you send us:</strong>{" "}
            if you email us, we receive your email address and what you write. A
            report started in the app also names the username and account ID you
            are reporting. We use it only to answer you and act on it.
          </li>
        </LegalList>
        <p>
          Nothing else. We collect no payment data, no contacts, and no location
          beyond what an IP address implies.
        </p>
        <p>
          On a title page in the app, the approximate country our hosting
          provider derives from your connection picks the region for where to
          watch and the age rating. It is not stored.
        </p>
      </LegalSection>

      <LegalSection title="Your profile and other users">
        <p>
          Every account with a username has a profile, which only signed in
          BeStats users can see, and only in the app. It is never on this
          website or in search engines. The only way to find someone is to type
          their exact username.
        </p>
        <LegalList>
          <li>
            <strong className="text-foreground">Anyone signed in</strong> who
            finds you sees your username and how many people follow you and you
            follow.
          </li>
          <li>
            <strong className="text-foreground">With access</strong> they also
            see your counts (movies and episodes watched, shows tracked, games
            finished), your personal ratings and your library pages. Never a
            time or watch date, and never a single episode&rsquo;s mark.
          </li>
          <li>
            <strong className="text-foreground">Public</strong> gives that
            access to anyone signed in.{" "}
            <strong className="text-foreground">Private</strong> gives it only
            to followers you approve; everyone else sees just your username and
            follow counts.
          </li>
        </LegalList>
        <p>
          When you create an account, Public is picked in advance and you can
          switch to Private before you finish. You can change it any time under
          Account in the app. Until you choose, nobody else can find your
          profile. Going private keeps your current followers; going public
          approves the requests waiting for you.
        </p>
        <p>
          Following someone public happens at once; following someone private
          sends a request they can approve or decline. If they decline, you are
          not told. Only you see the list of your followers and the people you
          follow. If you block someone, your profile is hidden from them as if
          your account did not exist, and any follow between you ends.
        </p>
      </LegalSection>

      <LegalSection title="Why we use it">
        <LegalList>
          <li>
            To provide your account and keep your tracking data. The legal basis
            is performing the contract you accept when you sign up (GDPR Art.
            6(1)(b)).
          </li>
          <li>
            To show your profile to other users as you set it, and to let you
            follow and block people. The legal basis is the same contract (GDPR
            Art. 6(1)(b)).
          </li>
          <li>
            To keep the service secure and stop abuse, for example through rate
            limits, a daily limit on new follows, an hourly limit on profile
            lookups, and logs. The legal basis is our legitimate interest in a
            safe service (GDPR Art. 6(1)(f)).
          </li>
          <li>
            To answer the messages you send us and act on reports. The legal
            basis is our legitimate interest in helping you and keeping BeStats
            safe (GDPR Art. 6(1)(f)).
          </li>
        </LegalList>
        <p>
          We send no marketing emails, show no ads, run no analytics, do no
          profiling and make no automated decisions about you. We never sell
          your data.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          BeStats is an app for iPhone and Android. This website only describes
          it and holds this policy and the Terms of Service: you can&rsquo;t
          sign in here, and it sets no cookies. The app keeps your sign in on
          your phone, encrypted, not in a cookie.
        </p>
        <p>
          There are no analytics, advertising or third party tracking cookies,
          so there is no consent banner. Fonts are served from BeStats itself,
          not loaded from another site.
        </p>
        <p>
          Pressing Trailer on a title in the app opens the trailer on YouTube,
          only after you press it. From then on YouTube&rsquo;s own privacy
          policy applies.
        </p>
      </LegalSection>

      <LegalSection title="Who processes your data">
        <p>These providers process personal data on our behalf:</p>
        <LegalList>
          {PROCESSORS.map((processor) => (
            <li key={processor.name}>
              <ExternalLink href={processor.url}>{processor.name}</ExternalLink>
              : {processor.purpose}
            </li>
          ))}
        </LegalList>
        <p>
          Catalog details come from{" "}
          <ExternalLink href={TMDB_HOME_URL}>TMDB</ExternalLink>. Our server
          makes the catalog requests, so TMDB never receives your account or
          tracking data. The app loads the images from TMDB&rsquo;s image
          service, which sees your IP address and device details, and
          TMDB&rsquo;s own privacy policy applies to them.
        </p>
        <p>
          Game details come from{" "}
          <ExternalLink href={IGDB_HOME_URL}>IGDB</ExternalLink> in the same
          way: our server makes the requests and sends no account or tracking
          data. The app loads game covers from IGDB&rsquo;s image service, which
          sees your IP address and device details, and IGDB&rsquo;s own privacy
          policy applies to them.
        </p>
        <p>
          The BeStats app for iPhone and Android talks to our server and our
          account store. It keeps your sign in on your phone, encrypted, and
          loads images straight from TMDB&rsquo;s and IGDB&rsquo;s image
          services, which see your IP address and device details. When it
          starts, it asks Expo&rsquo;s update service whether a newer version of
          the app is ready, sending a random install ID the app makes on first
          launch. That ID is not linked to your account.
        </p>
      </LegalSection>

      <LegalSection title="Transfers outside the EEA">
        <p>
          Your data is stored in the EU: the database is in{" "}
          {SUPABASE_REGION.name}. The app&rsquo;s server functions run on{" "}
          {HOSTING_PROVIDER.name}&rsquo;s servers in{" "}
          {HOSTING_PROVIDER.functionLocation}.
        </p>
        {PROCESSORS.flatMap((processor) =>
          processor.transfer ? (
            <p key={processor.name}>{processor.transfer}</p>
          ) : (
            []
          ),
        )}
      </LegalSection>

      <LegalSection title="How long we keep it">
        <p>
          Your account and tracking data stay until you delete your account. You
          can do that yourself under Account in the app: it removes your account
          and every mark, rating, tracked show, game and your username at once,
          together with your follows, follow requests and blocks in both
          directions, and cannot be undone. You can also ask us by email, and we
          then delete them within {DELETION_DAYS} days. Logs kept by our
          providers follow those providers&rsquo; own retention periods.
        </p>
        <p>
          A record of a profile lookup counts for one hour. We delete it the
          next time you look someone up after that, or with your account.
        </p>
        <p>
          We delete messages you send us within {MESSAGE_RETENTION_MONTHS}{" "}
          months of settling them.
        </p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>Under the GDPR you have the right to:</p>
        <LegalList>
          <li>access the personal data we hold about you;</li>
          <li>have inaccurate data corrected (rectification);</li>
          <li>have your data erased;</li>
          <li>restrict how we process it;</li>
          <li>
            data portability, which means a copy of your tracking data on
            request;
          </li>
          <li>object to processing based on our legitimate interests.</li>
        </LegalList>
        <p>
          Email <ContactEmail /> to use any of these rights. We answer within{" "}
          {RIGHTS_RESPONSE}. A copy of your data includes your follows, follow
          requests, blocks, your visibility choice and whether you dismissed the
          profile question. To stop showing your profile, switch it to Private
          in the app. You can also delete your account yourself under Account in
          the app.
        </p>
      </LegalSection>

      <LegalSection title="Complaints">
        <p>
          You can complain to the{" "}
          <ExternalLink href={SUPERVISORY_AUTHORITY.url}>
            {SUPERVISORY_AUTHORITY.name}
          </ExternalLink>
          , {SUPERVISORY_AUTHORITY.address}, or to the data protection authority
          where you live.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>
          BeStats is not for anyone under {MINIMUM_AGE}. If we learn that an
          account belongs to someone younger, we delete it.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          Row Level Security in the database limits each account to its own
          data, and the database itself, not the app, decides what another user
          may see of a profile. The app keeps your sign in encrypted on your
          phone, and Supabase stores passwords only as hashes. No system is
          perfectly secure, but we work to keep yours safe.
        </p>
      </LegalSection>

      <LegalSection title="Changes to this policy">
        <p>
          We post any material change on this page with a new Last updated date.
          The{" "}
          <Link href="/terms" className={LEGAL_LINK_CLASS}>
            Terms of Service
          </Link>{" "}
          set out the rules for using BeStats.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          <OperatorLink />, <ContactEmail />
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
