import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  alternates: { canonical: "/privacy" },
  description: "What Servo collects, who sees it, and what you can ask us to do with it.",
};

const sections: LegalSection[] = [
  {
    id: "collect",
    title: "What we collect",
    body: (
      <>
        <p>Only what the app needs to work. Specifically:</p>
        <ul>
          <li>
            <strong>Your account:</strong> name, email, password (stored only as a one-way hash, never as
            the password itself), phone number if you add one, and whether you signed up as a customer or a pro.
          </li>
          <li>
            <strong>Pro profiles:</strong> profession, bio, area, photo link, the services you offer and their
            prices.
          </li>
          <li>
            <strong>Host profiles and rooms:</strong> your about text, and each room&apos;s title, description,
            area, full address, price, deposit, house rules, dates and photo link.
          </li>
          <li>
            <strong>Bookings:</strong> the service, date and time, the address for the job, any details you add,
            the price at the time you booked, and the pro&apos;s cancellation policy at that time. If a booking
            is cancelled: who cancelled it, when, the reason given and whether it was late. If someone reports
            a no-show: who reported it, when, their note, and any dispute and its note.
          </li>
          <li>
            <strong>Stay requests:</strong> dates, your message to the host, the price, deposit and house rules at
            the time you asked.
          </li>
          <li>
            <strong>Messages:</strong> what you write to the other person on a booking or stay, when you sent it
            and when they read it.
          </li>
          <li>
            <strong>Reviews and reports:</strong> ratings and comments you write, and reports you make about
            rooms.
          </li>
          <li>
            <strong>Saved:</strong> the pros and rooms you save. Only you can see them; pros and hosts aren&apos;t
            told.
          </li>
          <li>
            <strong>Notifications:</strong> the updates in your bell, such as a new request or an accepted
            booking, with the other person&apos;s name, and whether you&apos;ve read them. Only you can see them.
          </li>
          <li>
            <strong>Calendar link:</strong> if you turn it on, a private link that shows your accepted jobs and
            stays (times, addresses and the other person&apos;s name) to whoever has it, such as your calendar
            app. Off until you turn it on; you can get a new link or turn it off at any time.
          </li>
          <li>
            <strong>Technical data:</strong> our servers log each request (what was asked for, the result and
            the time) to keep Servo running and secure. The companies that host Servo may also record your IP
            address. Our servers use your IP address for a short time to limit repeated requests, such as many
            sign-in attempts in a row.
          </li>
        </ul>
        <p>We don&apos;t take payments, so we never see card or bank details.</p>
      </>
    ),
  },
  {
    id: "who-sees",
    title: "Who sees what",
    body: (
      <>
        <ul>
          <li>
            <strong>Everyone:</strong> pro profiles and services; host names, about text and rooms, but only the
            room&apos;s area, never its address; reviews with the reviewer&apos;s name (on stays, first name and
            initial).
          </li>
          <li>
            <strong>The pro you book:</strong> your name, phone number and the job address, as soon as you send the
            request, so they can decide and get in touch. They also see how many accepted bookings you&apos;ve
            cancelled late, and how many jobs pros reported you didn&apos;t turn up for (and how many of those you
            disputed), in the last 12 months, as numbers only: not which jobs, which pros or anyone&apos;s notes.
          </li>
          <li>
            <strong>Cancellations:</strong> if you cancel a booking, the other side sees when you did and the
            reason you gave. A pro&apos;s count of late cancellations in the last 12 months shows on their profile.
          </li>
          <li>
            <strong>No-shows:</strong> if you report that the other side didn&apos;t turn up, they see your report and
            note, and you see their dispute if they make one. A pro&apos;s count of no-shows in the last 12 months
            (and how many were disputed) shows on their profile.
          </li>
          <li>
            <strong>Hosts and renters:</strong> each other&apos;s phone number and the room&apos;s full address, only
            once the host accepts the stay.
          </li>
          <li>
            <strong>Messages:</strong> only you and the other person on that booking or stay can read them, and
            they can see when you&apos;ve read theirs.
          </li>
          <li>
            <strong>Reports:</strong> the host never learns who reported their room.
          </li>
          <li>
            <strong>Servo&apos;s admins:</strong> account details, reports and moderation history, to handle
            reports, verify pros and hosts, and keep the marketplace safe. Every admin decision is recorded with
            who made it.
          </li>
        </ul>
        <p>
          We don&apos;t sell your data, and we don&apos;t share it with advertisers. The companies that host our
          servers and database store it on our behalf.
        </p>
      </>
    ),
  },
  {
    id: "emails",
    title: "Emails we send",
    body: (
      <>
        <p>
          We email you when something needs your attention: a new booking or stay request, when the other side
          accepts, declines, cancels or finishes one, when someone sends you a message, when a customer reviews
          your work or a pro replies to your review, and if Servo&apos;s team takes down your room or suspends
          your hosting. We also send reminders: the day before a job or move-in, and once, a few days after a
          job or stay, if you haven&apos;t reviewed it yet. You can turn messages, reminders, and reviews and
          replies off in your account settings or from the link in each of those emails. When you sign up, we
          email a link to confirm your address; when you ask to reset your password, we email a link that works
          once, for an hour. For both we keep only a scrambled copy of the link&apos;s code.
          We don&apos;t send newsletters or marketing.
        </p>
        <p>
          These emails go through an email delivery company, which receives your email address, your name and
          the details in the email (such as the service or room, the dates and the other person&apos;s name) only
          to deliver it.
        </p>
      </>
    ),
  },
  {
    id: "photos-and-errors",
    title: "Photos and error reports",
    body: (
      <>
        <p>
          Photos you upload for your profile, services or rooms are stored with an image hosting company and can
          be seen by anyone who has their link, like the rest of a public listing. Before a photo leaves your
          device, Servo shrinks it and removes its hidden details, such as where it was taken. Photos nobody
          uses any more are deleted a day later: one you uploaded but didn&apos;t save, one you replaced, the
          photo of a service or room you deleted, and your profile photo when you delete your account.
        </p>
        <p>
          When something breaks, Servo sends a report to an error tracking company so we can fix it. A report
          holds the error, the page or request it happened on (without what you searched for), your browser and
          device type, and, if you were signed in, your account&apos;s internal number. It doesn&apos;t include
          your name, email, IP address, passwords, messages or anything you typed into a form.
        </p>
        <p>
          Your browser also reports to the same company when it blocks something on a Servo page that our
          security rules don&apos;t allow. Your browser writes that report itself, so it includes the full page
          address, search terms too.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <p>
        Servo sets one cookie, which keeps you signed in. It can&apos;t be read by scripts on the page, and it
        expires after about a week or when you log out. We don&apos;t use advertising or analytics cookies, and no
        tracking scripts run on Servo.
      </p>
    ),
  },
  {
    id: "keep",
    title: "How long we keep it",
    body: (
      <>
        <p>
          We keep your account and what you&apos;ve added while your account exists. Bookings, stays, messages
          and reviews stay attached to the other person&apos;s history too, so they can see what was agreed.
        </p>
        <p>
          Notifications are deleted after 90 days. Records of admin decisions are kept after a room is deleted,
          so decisions can be checked later. Server
          logs are kept only as long as needed to run and secure the service.
        </p>
      </>
    ),
  },
  {
    id: "your-choices",
    title: "Your choices",
    body: (
      <>
        <p>
          In{" "}
          <Link href="/account" className="font-semibold text-brand-primary hover:underline">
            account settings
          </Link>{" "}
          you can change your name, phone number and password, choose which optional emails you get (new
          messages, reminders, and reviews and replies), turn your calendar link on or off, and delete your
          account. Each optional email also has
          an unsubscribe link. Pros can edit their
          profile and services, and hosts their profile and rooms; hosts can hide or delete rooms too. You can
          also ask us to:
        </p>
        <ul>
          <li>send you a copy of the data we hold about you</li>
          <li>correct something you can&apos;t change yourself, such as your email</li>
        </ul>
        <p>
          Deleting your account wipes your name, email, phone and profiles, takes your services and rooms off
          Servo, forgets what you saved (and other people&apos;s saves of you and your rooms), deletes your
          notifications (and other people&apos;s about your bookings and stays with them), stops your calendar
          link and signs you out
          everywhere. Finished bookings, stays, messages and reviews stay in the other
          person&apos;s history, shown as from &quot;Deleted user&quot;, and we keep records of reports and admin
          decisions.
        </p>
        <ContactLine purpose="To make any of these requests," />
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        Passwords are hashed, the sign-in cookie can&apos;t be read by page scripts, private details are only shown
        to the people above, and passwords and cookies are kept out of our logs. No system is perfectly secure,
        so use a password you don&apos;t use anywhere else.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes and contact",
    body: (
      <>
        <p>
          If we change this policy, we&apos;ll post the new version here and update the date at the top.
        </p>
        <ContactLine purpose="For any privacy question," />
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={
        <p>
          Servo is a local marketplace: you can book people nearby for jobs around the home, or rent a spare room
          from a local host. This page explains what we collect to make that work, who can see it, and what you can
          ask us to do with it. For the rules of using Servo, see the{" "}
          <Link href="/terms" className="font-semibold text-brand-primary hover:underline">
            terms of service
          </Link>
          .
        </p>
      }
      sections={sections}
      other={{ href: "/terms", label: "terms of service" }}
    />
  );
}
