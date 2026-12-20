import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of service",
  alternates: { canonical: "/terms" },
  description: "The rules for booking pros, renting rooms and hosting on Servo.",
};

const sections: LegalSection[] = [
  {
    id: "what-servo-is",
    title: "What Servo is",
    body: (
      <>
        <p>
          Servo is a marketplace. It helps you find local pros for jobs around the home, and local hosts with
          rooms to rent, and lets you send them a request. The pros and hosts are independent people, not Servo
          staff.
        </p>
        <p>
          When a pro accepts a booking or a host accepts a stay, the agreement is between the two of you. Servo
          isn&apos;t a party to it, doesn&apos;t do the work, and doesn&apos;t own or manage the rooms.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <ul>
        <li>Give your real name and contact details, and keep them up to date.</li>
        <li>Keep your password to yourself. You&apos;re responsible for what happens on your account.</li>
        <li>One person per account. Don&apos;t sign up for someone else or pretend to be someone you aren&apos;t.</li>
      </ul>
    ),
  },
  {
    id: "money",
    title: "Prices, payments and deposits",
    body: (
      <>
        <p>
          Pros and hosts set their own prices. The price shown when you send a request is the one saved on your
          booking or stay, even if it changes later.
        </p>
        <p>
          Servo doesn&apos;t take payments or hold deposits. You pay the pro or host directly, in the way you agree
          with them. Before you pay a deposit, read our{" "}
          <Link href="/rooms/guide" className="font-semibold text-brand-primary hover:underline">
            guide to deposits and agreements
          </Link>
          , and never pay before you&apos;ve seen the room or met the host.
        </p>
      </>
    ),
  },
  {
    id: "cancelling",
    title: "Cancelling a booking",
    body: (
      <>
        <p>
          Each pro picks a cancellation policy, shown on their profile and when you book: free cancellation until
          4 hours (Flexible), 24 hours (Standard) or 48 hours (Strict) before the job. Either side can cancel a
          booking at any time.
        </p>
        <p>
          Cancelling an accepted booking after that point counts as a late cancellation. You&apos;ll be asked to
          say why, and the reason is shared with the other side. Servo keeps a record of late cancellations:
          a pro&apos;s count for the last 12 months shows on their profile, and pros see a customer&apos;s count
          when they get a request from them. Servo doesn&apos;t charge cancellation fees, because it doesn&apos;t
          take payments.
        </p>
      </>
    ),
  },
  {
    id: "pros",
    title: "If you offer services",
    body: (
      <ul>
        <li>Only offer work you&apos;re able and allowed to do, with any licence or insurance your area requires.</li>
        <li>Describe your services and prices honestly, and keep them current.</li>
        <li>Use a customer&apos;s phone number and address only for the job they booked.</li>
        <li>Answer requests and keep the booking status up to date, including when a job is done.</li>
      </ul>
    ),
  },
  {
    id: "hosts",
    title: "If you host",
    body: (
      <ul>
        <li>
          Only list a room you have the right to rent out, and follow local rules on renting, safety and
          registration.
        </li>
        <li>Make sure the photos, price, deposit and house rules match the real room.</li>
        <li>Don&apos;t turn people away because of who they are.</li>
        <li>Use a renter&apos;s details only for their stay.</li>
        <li>
          Put the stay in writing with your renter. Servo offers an agreement summary to start from, but it
          isn&apos;t a contract written for your location.
        </li>
      </ul>
    ),
  },
  {
    id: "not-allowed",
    title: "What's not allowed",
    body: (
      <ul>
        <li>Scams, including asking for money for a room that doesn&apos;t exist or before a viewing</li>
        <li>Misleading listings, services or profiles</li>
        <li>Discrimination, harassment or threats</li>
        <li>Fake reviews, or reviews offered in exchange for something</li>
        <li>Using Servo to collect people&apos;s details for anything other than the booking or stay</li>
        <li>Trying to break, overload or get around how Servo works</li>
      </ul>
    ),
  },
  {
    id: "reviews",
    title: "Reviews",
    body: (
      <p>
        Only the customer who booked a job can review it, once it&apos;s done, and both sides of a stay can review
        it after it ends. Reviews must be honest and about that booking or stay. You can edit or delete your review
        of a job at any time, and a changed review is marked as edited. The provider can reply publicly under it.
        Replies follow the same rules, and we may remove reviews or replies that break these terms.
      </p>
    ),
  },
  {
    id: "verification",
    title: "Verification and moderation",
    body: (
      <>
        <p>
          Servo&apos;s team may verify a pro or host after checking who they are, and for pros, that they can do
          the work they offer. The verified badge shows a check was made at that time. It isn&apos;t a guarantee
          of anyone&apos;s work or behaviour, so still read reviews and use your judgement.
        </p>
        <p>
          Anyone signed in can report a room. Admins review reports and may take a room down, remove a verified
          badge, or suspend someone&apos;s hosting when these terms are broken. Where we take a room down, we tell
          the host why.
        </p>
      </>
    ),
  },
  {
    id: "liability",
    title: "Our responsibility",
    body: (
      <>
        <p>
          We work to keep Servo running and the marketplace honest, but we provide it as it is. We can&apos;t
          promise it will always be available or free of errors, and we aren&apos;t responsible for the work pros
          do, the rooms hosts offer, or what happens between you and them.
        </p>
        <p>
          Nothing in these terms takes away rights you have under the law where you live that can&apos;t be
          given up by agreement.
        </p>
      </>
    ),
  },
  {
    id: "ending",
    title: "Ending your use of Servo",
    body: (
      <>
        <p>
          You can delete your account at any time in{" "}
          <Link href="/account" className="font-semibold text-brand-primary hover:underline">
            account settings
          </Link>
          , once any accepted bookings or stays are finished or cancelled; the{" "}
          <Link href="/privacy#your-choices" className="font-semibold text-brand-primary hover:underline">
            privacy policy
          </Link>{" "}
          explains what&apos;s kept. We may suspend or close accounts that break these terms.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes and contact",
    body: (
      <>
        <p>
          If we change these terms, we&apos;ll post the new version here and update the date at the top. Using
          Servo after that means you accept the new terms.
        </p>
        <ContactLine purpose="For any question about these terms," />
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      intro={
        <p>
          These are the rules for using Servo to book pros, rent rooms and host. By creating an account or using
          Servo, you agree to them. How we handle your data is in the{" "}
          <Link href="/privacy" className="font-semibold text-brand-primary hover:underline">
            privacy policy
          </Link>
          .
        </p>
      }
      sections={sections}
      other={{ href: "/privacy", label: "privacy policy" }}
    />
  );
}
