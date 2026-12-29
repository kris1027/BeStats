import { TMDB_ATTRIBUTION } from "@bestats/core/legal/attribution";
import {
  COMPLAINT_RESPONSE_DAYS,
  DELETION_DAYS,
  IGDB_ATTRIBUTION,
  MINIMUM_AGE,
  OPERATOR_COUNTRY,
  USERNAME_REPORT_DAYS,
} from "@bestats/core/legal/operator";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ContactEmail,
  LEGAL_LINK_CLASS,
  LegalDocument,
  LegalList,
  LegalSection,
  OperatorLink,
} from "@/components/legal/legal-document";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "The rules for using BeStats, a free app and website for tracking movies, TV shows and games.",
  path: "/terms",
});

/**
 * `/terms` (spec 0017, AC-6, AC-7, AC-9 to AC-12).
 *
 * Fully static, like `/privacy`. Operator facts come from
 * `lib/legal/operator.ts`, the TMDB notice from `TMDB_ATTRIBUTION` and the
 * IGDB credit from `IGDB_ATTRIBUTION` (spec 0032, AC-9), so none is restated
 * here. The text follows the spec's Terms of Service facts
 * table and promises nothing the app does not do.
 */
export default function TermsPage() {
  return (
    <LegalDocument title="Terms of Service">
      <LegalSection title="About BeStats">
        <p>
          BeStats is a free app for iPhone and Android, with an information
          website, for tracking the movies, TV shows and games you watch and
          play, run by <OperatorLink /> as a non commercial personal project. It
          is not a streaming service and hosts no video.
        </p>
        <p>
          By creating an account you accept these terms. The agreement starts
          when you sign up.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <LegalList>
          <li>You must be at least {MINIMUM_AGE} years old.</li>
          <li>Sign up with an email address you control.</li>
          <li>Keep your password private.</li>
          <li>One account is for one person.</li>
        </LegalList>
        <p>
          How we handle your data is explained in the{" "}
          <Link href="/privacy" className={LEGAL_LINK_CLASS}>
            Privacy Policy
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="Technical requirements">
        <p>
          The BeStats app for iPhone and Android needs a supported phone, an
          internet connection, and an email address for an account. It may
          download updates to itself automatically.
        </p>
        <p>
          The website only describes the app and holds these terms and the
          Privacy Policy. You can&rsquo;t sign in or manage an account there.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>When you use BeStats, please don&rsquo;t:</p>
        <LegalList>
          <li>use it for anything unlawful;</li>
          <li>try to reach other people&rsquo;s data;</li>
          <li>attack, overload or probe the service;</li>
          <li>scrape it automatically or access it in bulk;</li>
          <li>harass other users, or follow people in bulk.</li>
        </LegalList>
        <p>
          Your profile shows your username to other signed in users and, when
          you make it public or approve a follower, your counts, ratings and
          library pages. You choose Public or Private, and can change it any
          time under Account in the app. The{" "}
          <Link
            href="/privacy#your-profile-and-other-users"
            className={LEGAL_LINK_CLASS}
          >
            Privacy Policy
          </Link>{" "}
          explains who sees what.
        </p>
      </LegalSection>

      <LegalSection title="Usernames">
        <p>
          Your username is visible to other BeStats users. When you choose one,
          please don&rsquo;t:
        </p>
        <LegalList>
          <li>pretend to be another person, a brand or BeStats;</li>
          <li>use anything offensive, hateful, sexual or unlawful.</li>
        </LegalList>
        <p>
          We may reset a username that breaks these rules, and you then choose a
          new one. Repeated breaches may lead to suspension, as set out under
          Ending your account.
        </p>
        <p>
          To report a username, email <ContactEmail /> with the username and
          what is wrong with it. In the app, Report username in the menu on a
          profile opens that email for you. We look at every report within{" "}
          {USERNAME_REPORT_DAYS} days.
        </p>
      </LegalSection>

      <LegalSection title="Catalog data, TMDB and IGDB">
        <p>
          Titles, images and details come from TMDB. We can&rsquo;t guarantee
          that they are accurate or complete.
        </p>
        <p>{TMDB_ATTRIBUTION}</p>
        <p>
          TMDB community ratings belong to TMDB. Your own ratings are yours.
        </p>
        <p>
          Game details and images come from IGDB. We can&rsquo;t guarantee that
          they are accurate or complete.
        </p>
        <p>{IGDB_ATTRIBUTION}</p>
        <p>
          IGDB community ratings belong to IGDB. Your own ratings are yours.
        </p>
      </LegalSection>

      <LegalSection title="Availability and changes to the service">
        <p>
          BeStats is provided free and as is. Features may change or stop, and
          we give notice in the app or on this website where reasonably
          possible.
        </p>
      </LegalSection>

      <LegalSection title="Ending your account">
        <p>
          You can stop using BeStats at any time and delete your account
          yourself under Account in the app. Deletion is immediate and cannot be
          undone. You can also ask for it by emailing <ContactEmail />, and we
          handle that within {DELETION_DAYS} days. We may suspend an account
          that breaks these terms.
        </p>
      </LegalSection>

      <LegalSection title="Liability">
        <p>
          Our liability is limited as far as the law allows. Nothing in these
          terms limits liability that cannot be limited by law, including for
          intentional harm, or takes away your rights as a consumer.
        </p>
      </LegalSection>

      <LegalSection title="Complaints">
        <p>
          Email <ContactEmail /> describing the issue. We answer within{" "}
          {COMPLAINT_RESPONSE_DAYS} days.
        </p>
      </LegalSection>

      <LegalSection title="Governing law">
        <p>
          These terms are governed by the law of {OPERATOR_COUNTRY}. If you are
          a consumer, you keep the protection of the mandatory laws of the
          country where you live. Disputes go to the courts the law assigns.
        </p>
      </LegalSection>

      <LegalSection title="Changes to these terms">
        <p>
          We post any material change here with a new Last updated date.
          Continuing to use BeStats after that means you accept the changed
          terms.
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
