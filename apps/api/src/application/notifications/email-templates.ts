import type { EmailMessage } from "../ports/email-sender.port.js";

/** Settings every email needs: where the app lives and which clock to show times in. */
export interface EmailSettings {
  /** e.g. "https://servo.example.com", no trailing slash */
  appUrl: string;
  /** IANA time zone for job times, e.g. "Asia/Kathmandu" */
  timeZone: string;
  /** On emails people can turn off: what kind it is, and links that turn it off. */
  unsubscribe?: {
    /** e.g. "new messages" */
    what: string;
    /** The page with an Unsubscribe button. */
    url: string;
    /** For mail apps' own Unsubscribe button (RFC 8058): a POST here unsubscribes at once. */
    oneClickUrl: string;
  };
}

export type Email = Omit<EmailMessage, "to">;

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);

/** "Tue, Dec 16 at 2:30 PM" in the app's time zone. */
export function formatJobTime(iso: string, timeZone: string): string {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone }).format(date);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(date);
  return `${day} at ${time}`;
}

/** "YYYY-MM-DD" -> "Dec 16, 2026". Calendar days, so no time zone shift. */
export function formatDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

interface Layout {
  subject: string;
  greeting: string;
  /** Paragraphs of plain text; escaped for HTML. */
  lines: string[];
  /** Label/value pairs shown as a small summary. */
  facts?: [string, string][];
  action: { label: string; path: string };
}

/** One simple, readable layout for every notification, as HTML and as plain text. */
function render(settings: EmailSettings, { subject, greeting, lines, facts = [], action }: Layout): Email {
  const url = `${settings.appUrl}${action.path}`;
  const { unsubscribe } = settings;
  const footer = unsubscribe
    ? `You're getting this because you get emails about ${unsubscribe.what} on Servo.`
    : "You're getting this because of activity on your Servo account.";
  const settingsUrl = `${settings.appUrl}/account#emails`;

  const text = [
    greeting,
    "",
    ...lines.flatMap((line) => [line, ""]),
    ...facts.map(([label, value]) => `${label}: ${value}`),
    ...(facts.length ? [""] : []),
    `${action.label}: ${url}`,
    "",
    "Servo",
    footer,
    ...(unsubscribe ? [`Unsubscribe: ${unsubscribe.url}`, `Email settings: ${settingsUrl}`] : []),
  ].join("\n");

  const factRows = facts
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 16px 4px 0;color:#5E5A6B">${escape(label)}</td><td style="padding:4px 0;font-weight:600">${escape(value)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;background:#FBF9F6;font-family:Helvetica,Arial,sans-serif;color:#1F1B2D">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #E7E3EE;border-radius:16px">
        <tr><td style="padding:28px 32px 8px;font-size:20px;font-weight:700;color:#6041A5">Servo</td></tr>
        <tr><td style="padding:8px 32px 24px;font-size:16px;line-height:1.55">
          <p style="margin:0 0 16px">${escape(greeting)}</p>
          ${lines.map((line) => `<p style="margin:0 0 16px">${escape(line)}</p>`).join("\n          ")}
          ${factRows ? `<table role="presentation" style="margin:0 0 20px;font-size:15px">${factRows}</table>` : ""}
          <a href="${escape(url)}" style="display:inline-block;background:#6041A5;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">${escape(action.label)}</a>
        </td></tr>
        <tr><td style="padding:16px 32px 28px;border-top:1px solid #F0EDF4;font-size:13px;color:#5E5A6B">${escape(footer)}${
          unsubscribe
            ? ` <a href="${escape(unsubscribe.url)}" style="color:#5E5A6B">Unsubscribe</a> · <a href="${escape(settingsUrl)}" style="color:#5E5A6B">Email settings</a>`
            : ""
        }</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const headers = unsubscribe
    ? { "List-Unsubscribe": `<${unsubscribe.oneClickUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
    : undefined;
  return { subject, text, html, ...(headers ? { headers } : {}) };
}

/** 1 -> "every week", 2 -> "every 2 weeks" */
export const repeatLabel = (everyWeeks: number) => (everyWeeks === 1 ? "every week" : `every ${everyWeeks} weeks`);

const hi = (name: string) => `Hi ${name.split(" ")[0]},`;

// ---------- Bookings ----------

export interface BookingFacts {
  id: string;
  service: string;
  scheduledAt: string;
  address: string;
  price: number;
  customerName: string;
  providerName: string;
}

const bookingFacts = (b: BookingFacts, settings: EmailSettings): [string, string][] => [
  ["Service", b.service],
  ["When", formatJobTime(b.scheduledAt, settings.timeZone)],
  ["Price", money(b.price)],
];

export const bookingEmails = {
  requested: (b: BookingFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `New booking request: ${b.service}`,
      greeting: hi(to),
      lines: [`${b.customerName} would like to book you. Accept or decline it in Servo.`],
      facts: [...bookingFacts(b, s), ["Where", b.address]],
      action: { label: "Open the request", path: `/bookings/${b.id}` },
    }),
  accepted: (b: BookingFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${b.providerName} accepted your booking`,
      greeting: hi(to),
      lines: [
        `Good news: ${b.providerName} accepted your booking and may contact you to confirm the details.`,
        "Open the calendar file attached to this email to add the job to your calendar.",
      ],
      facts: bookingFacts(b, s),
      action: { label: "See your booking", path: `/bookings/${b.id}` },
    }),
  rejected: (b: BookingFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${b.providerName} can't take your booking`,
      greeting: hi(to),
      lines: [`${b.providerName} can't take this booking. Other local pros may be free for the same job.`],
      facts: bookingFacts(b, s),
      action: { label: "Find another pro", path: "/services" },
    }),
  completed: (b: BookingFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `How did ${b.providerName} do?`,
      greeting: hi(to),
      lines: [
        `${b.providerName} marked your ${b.service} job as done.`,
        "A short review helps the next person choose, and it helps good pros get booked.",
      ],
      action: { label: "Leave a review", path: `/bookings/${b.id}#review` },
    }),
  cancelled: (
    b: BookingFacts,
    to: string,
    by: string,
    s: EmailSettings,
    details: { reason: string | null; lateHours: number | null } = { reason: null, lateHours: null },
  ) =>
    render(s, {
      subject: `Booking cancelled: ${b.service}`,
      greeting: hi(to),
      lines: [
        details.lateHours === null
          ? `${by} cancelled this booking.`
          : `${by} cancelled this booking less than ${details.lateHours} hours before the job, which counts as a late cancellation.`,
        ...(details.reason ? [`Their reason: "${details.reason}"`] : []),
      ],
      facts: bookingFacts(b, s),
      action: { label: "See the booking", path: `/bookings/${b.id}` },
    }),
  reviewed: (b: BookingFacts, review: { rating: number; comment: string | null }, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${b.customerName} reviewed your ${b.service} job`,
      greeting: hi(to),
      lines: [
        `${b.customerName} gave you ${review.rating} out of 5 stars.`,
        ...(review.comment ? [`"${review.comment}"`] : []),
        "You can reply publicly from the booking. A short, friendly reply shows future customers you care.",
      ],
      action: { label: "See the review", path: `/bookings/${b.id}#review` },
    }),
  replied: (b: BookingFacts, reply: string, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${b.providerName} replied to your review`,
      greeting: hi(to),
      lines: [`${b.providerName} replied to your review of the ${b.service} job:`, `"${reply}"`],
      action: { label: "See the reply", path: `/bookings/${b.id}#review` },
    }),
  /** One side asked for a new time; to the other side, who decides. */
  timeProposed: (b: BookingFacts, change: { fromAt: string; toAt: string }, by: string, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${by} asked for a new time: ${b.service}`,
      greeting: hi(to),
      lines: [
        `${by} would like to move the ${b.service} job to ${formatJobTime(change.toAt, s.timeZone)}.`,
        "It keeps its current time until you accept. If the new time doesn't suit you, decline it or ask for another.",
      ],
      facts: [
        ["Service", b.service],
        ["Booked for", formatJobTime(change.fromAt, s.timeZone)],
        ["New time", formatJobTime(change.toAt, s.timeZone)],
      ],
      action: { label: "Answer the request", path: `/bookings/${b.id}` },
    }),
  /** The other side accepted the time `to` asked for. `confirmed`: that also confirmed a pending request. */
  timeAccepted: (
    b: BookingFacts,
    from: string,
    by: string,
    to: string,
    s: EmailSettings,
    { confirmed, calendarFile }: { confirmed: boolean; calendarFile: boolean },
  ) =>
    render(s, {
      subject: `${by} accepted the new time: ${b.service}`,
      greeting: hi(to),
      lines: [
        `${by} accepted moving the ${b.service} job to ${formatJobTime(b.scheduledAt, s.timeZone)}.${confirmed ? " The booking is confirmed." : ""}`,
        ...(calendarFile ? ["Open the calendar file attached to this email to update your calendar."] : []),
      ],
      facts: [["Service", b.service], ["Was", formatJobTime(from, s.timeZone)], ["Now", formatJobTime(b.scheduledAt, s.timeZone)], ["Price", money(b.price)]],
      action: { label: "See the booking", path: `/bookings/${b.id}` },
    }),
  /** The customer moved a request the provider hasn't answered yet; to the provider. */
  timeMoved: (b: BookingFacts, from: string, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${b.customerName} changed the time of a request: ${b.service}`,
      greeting: hi(to),
      lines: [`${b.customerName} changed the time of their ${b.service} request. It's still waiting for you to accept or decline.`],
      facts: [["Service", b.service], ["Was", formatJobTime(from, s.timeZone)], ["Now", formatJobTime(b.scheduledAt, s.timeZone)], ["Where", b.address]],
      action: { label: "Open the request", path: `/bookings/${b.id}` },
    }),
  /** The other side declined the time `to` asked for. */
  timeDeclined: (b: BookingFacts, toAt: string, by: string, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${by} can't make the new time: ${b.service}`,
      greeting: hi(to),
      lines: [
        `${by} declined moving the ${b.service} job to ${formatJobTime(toAt, s.timeZone)}. It keeps its time: ${formatJobTime(b.scheduledAt, s.timeZone)}.`,
        "You can ask for another time from the booking.",
      ],
      facts: bookingFacts(b, s),
      action: { label: "See the booking", path: `/bookings/${b.id}` },
    }),
  /** The day before the job, to the customer. */
  reminderForCustomer: (b: BookingFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `Reminder: ${b.service} on ${formatJobTime(b.scheduledAt, s.timeZone)}`,
      greeting: hi(to),
      lines: [
        `${b.providerName} is coming for your ${b.service} job.`,
        `Need another time? Ask ${b.providerName} for one from the booking.`,
      ],
      facts: [...bookingFacts(b, s), ["Where", b.address]],
      action: { label: "See your booking", path: `/bookings/${b.id}` },
    }),
  /** The day before the job, to the pro. */
  reminderForProvider: (b: BookingFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `Reminder: ${b.service} for ${b.customerName} on ${formatJobTime(b.scheduledAt, s.timeZone)}`,
      greeting: hi(to),
      lines: [
        `You have a job with ${b.customerName}: ${b.service}.`,
        `Running late or need details? Message ${b.customerName} from the booking.`,
      ],
      facts: [...bookingFacts(b, s), ["Where", b.address]],
      action: { label: "See the booking", path: `/bookings/${b.id}` },
    }),
  /** A few days after the job, to a customer who hasn't reviewed it. Sent once. */
  /** One side reported that the other didn't turn up; to the side reported. */
  noShowReported: (
    b: BookingFacts,
    to: string,
    reporter: string,
    report: { note: string | null; disputeUntil: string },
    s: EmailSettings,
  ) =>
    render(s, {
      subject: `${reporter} reported that you didn't turn up: ${b.service}`,
      greeting: hi(to),
      lines: [
        `${reporter} reported that you didn't turn up for this job. It counts as a no-show on your record for 12 months.`,
        ...(report.note ? [`What they said: "${report.note}"`] : []),
        `If that's not what happened, you can dispute it from the booking until ${formatJobTime(report.disputeUntil, s.timeZone)}. Your side is shown next to theirs, and the count says it's disputed.`,
      ],
      facts: bookingFacts(b, s),
      action: { label: "See the booking", path: `/bookings/${b.id}` },
    }),
  /** The side reported disputed the report; to the side that made it. */
  noShowDisputed: (b: BookingFacts, to: string, by: string, note: string, s: EmailSettings) =>
    render(s, {
      subject: `${by} disputed your no-show report: ${b.service}`,
      greeting: hi(to),
      lines: [
        `${by} disputed your report that they didn't turn up for this job.`,
        `What they said: "${note}"`,
        "The report stays on the booking, marked as disputed. You can still message each other about it for two weeks after the report.",
      ],
      facts: bookingFacts(b, s),
      action: { label: "See the booking", path: `/bookings/${b.id}` },
    }),
  /** A day after an accepted job's time, when it was never started; to the provider. */
  noShowNudge: (b: BookingFacts, to: string, reportUntil: string, s: EmailSettings) =>
    render(s, {
      subject: `Did the ${b.service} job happen?`,
      greeting: hi(to),
      lines: [
        `Your job with ${b.customerName} was booked for ${formatJobTime(b.scheduledAt, s.timeZone)}, but it hasn't been started in Servo.`,
        `If it happened, open the booking to start it and mark it completed. If ${b.customerName} wasn't there, you can report a no-show until ${formatJobTime(reportUntil, s.timeZone)}. This is the only reminder we'll send.`,
      ],
      action: { label: "Open the booking", path: `/bookings/${b.id}` },
    }),
  repeatBooked: (b: BookingFacts, everyWeeks: number, to: string, s: EmailSettings) =>
    render(s, {
      subject: `Your next ${b.service} is requested`,
      greeting: hi(to),
      lines: [
        `Your ${b.service} with ${b.providerName} repeats ${repeatLabel(everyWeeks)}, so we've asked for the next one. ${b.providerName} still needs to accept it.`,
        "You can change the time, cancel this one, or stop repeating from the booking.",
      ],
      facts: bookingFacts(b, s),
      action: { label: "View the booking", path: `/bookings/${b.id}` },
    }),
  repeatEnded: (
    b: BookingFacts,
    why: { reason: "unavailable"; triedAt: string; bookAgainPath: string } | { reason: "service-gone" },
    to: string,
    s: EmailSettings,
  ) =>
    why.reason === "unavailable"
      ? render(s, {
          subject: `Your ${b.service} isn't repeating any more`,
          greeting: hi(to),
          lines: [
            `We couldn't ask ${b.providerName} for your next ${b.service}: ${formatJobTime(why.triedAt, s.timeZone)} isn't free for them, so it has stopped repeating.`,
            "Book again to choose another time. You can set it to repeat again.",
          ],
          action: { label: "Book again", path: why.bookAgainPath },
        })
      : render(s, {
          subject: `Your ${b.service} isn't repeating any more`,
          greeting: hi(to),
          lines: [`${b.providerName} isn't offering ${b.service} any more, so it has stopped repeating.`],
          action: { label: "Find another pro", path: "/services" },
        }),
  repeatStopped: (b: BookingFacts, by: string, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${by} stopped repeating ${b.service}`,
      greeting: hi(to),
      lines: [`${by} stopped repeating ${b.service}. No more requests will be made; jobs already booked stay as they are.`],
      action: { label: "View the booking", path: `/bookings/${b.id}` },
    }),
  reviewNudge: (b: BookingFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `How did ${b.providerName} do?`,
      greeting: hi(to),
      lines: [
        `You haven't reviewed your ${b.service} job with ${b.providerName} yet.`,
        "It takes a minute, helps your neighbours choose, and helps good pros get booked. This is the only reminder we'll send.",
      ],
      action: { label: "Leave a review", path: `/bookings/${b.id}#review` },
    }),
};

// ---------- Stays ----------

export interface StayFacts {
  id: string;
  room: string;
  startDate: string;
  endDate: string;
  total: number;
  hostName: string;
  renterName: string;
}

const stayFacts = (r: StayFacts): [string, string][] => [
  ["Room", r.room],
  ["Dates", `${formatDay(r.startDate)} to ${formatDay(r.endDate)}`],
  ["Total", money(r.total)],
];

export const stayEmails = {
  requested: (r: StayFacts, to: string, message: string | null, s: EmailSettings) =>
    render(s, {
      subject: `New stay request: ${r.room}`,
      greeting: hi(to),
      lines: [
        `${r.renterName} would like to stay. Accept or decline it in Servo.`,
        ...(message ? [`Their message: "${message}"`] : []),
      ],
      facts: stayFacts(r),
      action: { label: "Open the request", path: `/stays/${r.id}` },
    }),
  accepted: (r: StayFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${r.hostName} accepted your stay`,
      greeting: hi(to),
      lines: [
        `${r.hostName} accepted your stay. You can now see the address and each other's phone number.`,
        "Before you pay a deposit, put the stay in writing: Servo has an agreement summary you can print.",
        "Open the calendar file attached to this email to add the stay to your calendar.",
      ],
      facts: stayFacts(r),
      action: { label: "See your stay", path: `/stays/${r.id}` },
    }),
  declined: (r: StayFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${r.hostName} can't host you this time`,
      greeting: hi(to),
      lines: [`${r.hostName} declined your request for these dates. Other rooms may be free.`],
      facts: stayFacts(r),
      action: { label: "Find another room", path: "/rooms" },
    }),
  ended: (r: StayFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `How was your stay at ${r.room}?`,
      greeting: hi(to),
      lines: [
        `${r.hostName} marked your stay as ended.`,
        "You can each review the other for a limited time; reviews appear once you both have, or when the time is up.",
      ],
      action: { label: "Leave a review", path: `/stays/${r.id}#review` },
    }),
  cancelled: (r: StayFacts, to: string, by: string, s: EmailSettings) =>
    render(s, {
      subject: `Stay cancelled: ${r.room}`,
      greeting: hi(to),
      lines: [`${by} cancelled this stay.`],
      facts: stayFacts(r),
      action: { label: "See the stay", path: `/stays/${r.id}` },
    }),
  /** The day before move-in, to the renter. */
  moveInForRenter: (r: StayFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `Moving in tomorrow: ${r.room}`,
      greeting: hi(to),
      lines: [
        `Your stay at ${r.room} starts tomorrow.`,
        `The address and ${r.hostName}'s phone number are on your stay page, and you can message them there.`,
      ],
      facts: stayFacts(r),
      action: { label: "See your stay", path: `/stays/${r.id}` },
    }),
  /** The day before move-in, to the host. */
  moveInForHost: (r: StayFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `${r.renterName} moves in tomorrow`,
      greeting: hi(to),
      lines: [
        `${r.renterName} moves into ${r.room} tomorrow.`,
        "When they arrive, mark the stay started in Servo.",
      ],
      facts: stayFacts(r),
      action: { label: "See the stay", path: `/stays/${r.id}` },
    }),
  /** A few days after the stay ended, to whoever hasn't reviewed it yet. Sent once. */
  reviewNudge: (r: StayFacts, other: string, deadline: Date, to: string, s: EmailSettings) =>
    render(s, {
      subject: `Still time to review your stay at ${r.room}`,
      greeting: hi(to),
      lines: [
        `You haven't reviewed your stay with ${other} yet. Reviews close on ${formatJobTime(deadline.toISOString(), s.timeZone)}.`,
        "Reviews appear once you've both written one, or when the time is up. This is the only reminder we'll send.",
      ],
      action: { label: "Leave a review", path: `/stays/${r.id}#review` },
    }),
};

// ---------- Moderation ----------

export const moderationEmails = {
  roomTakenDown: (room: { title: string }, reason: string, to: string, s: EmailSettings) =>
    render(s, {
      subject: `Your room was taken down: ${room.title}`,
      greeting: hi(to),
      lines: [
        `Servo's team took down "${room.title}", so it no longer shows in search. Pending requests for it were cancelled.`,
        `The reason: ${reason}`,
      ],
      action: { label: "Open hosting", path: "/hosting" },
    }),
  hostingSuspended: (reason: string, to: string, s: EmailSettings) =>
    render(s, {
      subject: "Your hosting on Servo is suspended",
      greeting: hi(to),
      lines: [
        "Servo's team suspended your hosting. Your rooms are hidden, and you can't list rooms or accept stays for now. Pending requests were cancelled.",
        `The reason: ${reason}`,
      ],
      action: { label: "Open hosting", path: "/hosting" },
    }),
};

// ---------- Account ----------

export const accountEmails = {
  confirmEmail: (token: string, hours: number, to: string, s: EmailSettings) =>
    render(s, {
      subject: "Confirm your email for Servo",
      greeting: hi(to),
      lines: [
        "Welcome to Servo! Please confirm this is your email address, so booking updates reach you.",
        `Pros and hosts need this before their services or rooms go public. The link works for ${hours / 24} days.`,
        "If you didn't sign up for Servo, ignore this email.",
      ],
      action: { label: "Confirm my email", path: `/confirm-email?token=${encodeURIComponent(token)}` },
    }),
  passwordReset: (token: string, minutes: number, to: string, s: EmailSettings) =>
    render(s, {
      subject: "Reset your Servo password",
      greeting: hi(to),
      lines: [
        `Someone (we hope you) asked to reset the password for your Servo account. The link below works once, for the next ${minutes} minutes.`,
        "If you didn't ask, ignore this email: your password stays as it is.",
      ],
      action: { label: "Choose a new password", path: `/reset-password?token=${encodeURIComponent(token)}` },
    }),
};

// ---------- Messages ----------

export interface MessageFacts {
  /** Who wrote it. */
  from: string;
  /** The service or room it's about. */
  about: string;
  /** Where to read and reply, e.g. "/bookings/<id>". */
  path: string;
  body: string;
}

/** Long messages are cut in the email; the whole thread is a click away. */
const PREVIEW_LENGTH = 500;

export const messageEmails = {
  received: (m: MessageFacts, to: string, s: EmailSettings) =>
    render(s, {
      subject: `New message from ${m.from} about ${m.about}`,
      greeting: hi(to),
      lines: [
        `${m.from} sent you a message about ${m.about}:`,
        m.body.length > PREVIEW_LENGTH ? `${m.body.slice(0, PREVIEW_LENGTH)}…` : m.body,
        "We'll email you again once you've read it and they write more.",
      ],
      action: { label: "Read and reply", path: m.path },
    }),
};
