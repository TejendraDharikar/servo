import type { BookingDto, CalendarFeedDto, ChangeCalendarFeedRequest, RentalDto } from "@servo/contracts";
import type { CalendarFeedLinks, CalendarFeedRepository } from "../../ports/calendar-feed.port.js";
import { bookingEvent, stayEvent, type CalendarBooking, type CalendarStay } from "../../calendar/calendar-events.js";
import { toICalendar } from "../../../domain/calendar/icalendar.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";

/** Where links in calendar events point, e.g. https://servo.example. */
export interface CalendarSettings {
  appUrl: string;
  now?: () => Date;
}

/** The feed keeps a month of the past, so a job from last week is still there. */
const FEED_PAST_DAYS = 30;
const FEED_LIMIT = 500;

interface Reader<I, O> {
  execute(input: I): Promise<O>;
}

export function calendarBooking(b: BookingDto, as: CalendarBooking["as"]): CalendarBooking {
  return {
    id: b.id,
    service: b.service.name,
    scheduledAt: new Date(b.scheduledAt),
    durationMinutes: b.durationMinutes,
    address: b.address,
    providerName: b.provider.name,
    customerName: b.customer.name,
    as,
  };
}

/** One accepted or started job as a calendar file, for either side of it. */
export class GetBookingCalendar {
  constructor(
    private readonly getBooking: Reader<{ userId: string; bookingId: string }, BookingDto>,
    private readonly providerUserOf: (providerId: string) => Promise<string | null>,
    private readonly settings: CalendarSettings,
  ) {}

  async execute({ userId, bookingId }: { userId: string; bookingId: string }): Promise<string> {
    const booking = await this.getBooking.execute({ userId, bookingId }); // checks who may see it
    if (booking.status !== "ACCEPTED" && booking.status !== "IN_PROGRESS") {
      throw new ConflictError("Only accepted bookings can be added to a calendar.");
    }
    const as = (await this.providerUserOf(booking.provider.id)) === userId ? "provider" : "customer";
    return toICalendar([bookingEvent(calendarBooking(booking, as), this.settings.appUrl)], { now: this.settings.now?.() });
  }
}

/** One accepted or started stay as a calendar file, for the renter or the host. */
export class GetStayCalendar {
  constructor(
    private readonly getRental: Reader<{ userId: string; rentalId: string }, RentalDto>,
    private readonly settings: CalendarSettings,
  ) {}

  async execute({ userId, rentalId }: { userId: string; rentalId: string }): Promise<string> {
    const stay = await this.getRental.execute({ userId, rentalId }); // checks who may see it
    if ((stay.status !== "ACCEPTED" && stay.status !== "ACTIVE") || !stay.address) {
      throw new ConflictError("Only accepted stays can be added to a calendar.");
    }
    const event: CalendarStay = {
      id: stay.id,
      room: stay.listing.title,
      startDate: stay.startDate,
      endDate: stay.endDate,
      address: stay.address,
      hostName: stay.host.name,
      renterName: stay.renter.name,
      as: stay.viewerRole,
    };
    return toICalendar([stayEvent(event, this.settings.appUrl)], { now: this.settings.now?.() });
  }
}

export class GetCalendarFeedSettings {
  constructor(
    private readonly feeds: CalendarFeedRepository,
    private readonly links: CalendarFeedLinks,
  ) {}

  async execute({ userId }: { userId: string }): Promise<CalendarFeedDto> {
    const feed = await this.feeds.getFeed(userId);
    if (!feed) throw new NotFoundError("Account");
    return { token: feed.on ? this.links.token(userId, feed.version) : null };
  }
}

/** Turns the feed on (keeping its link), makes a new link (the old one stops working), or turns it off. */
export class ChangeCalendarFeed {
  constructor(
    private readonly feeds: CalendarFeedRepository,
    private readonly links: CalendarFeedLinks,
  ) {}

  async execute({ userId, action }: ChangeCalendarFeedRequest & { userId: string }): Promise<CalendarFeedDto> {
    const feed = await this.feeds.getFeed(userId);
    if (!feed) throw new NotFoundError("Account");
    if (action === "on" && feed.on) return { token: this.links.token(userId, feed.version) };
    if (action === "off") {
      await this.feeds.setFeed(userId, { on: false, version: feed.version });
      return { token: null };
    }
    // A link that was ever turned off or reset never works again.
    const next = { on: true, version: feed.version + 1 };
    await this.feeds.setFeed(userId, next);
    return { token: this.links.token(userId, next.version) };
  }
}

const NO_FEED = "This calendar link doesn't work any more. Get the current one from your account settings on Servo.";

/** The feed itself, for calendar apps: no sign-in, the signed link is the key. */
export class GetCalendarFeed {
  constructor(
    private readonly feeds: CalendarFeedRepository,
    private readonly links: CalendarFeedLinks,
    private readonly settings: CalendarSettings,
  ) {}

  async execute({ token }: { token: string }): Promise<string> {
    const link = this.links.read(token);
    const feed = link && (await this.feeds.getFeed(link.userId));
    if (!link || !feed || !feed.on || feed.version !== link.version) throw NotFoundError.saying(NO_FEED);

    const now = this.settings.now?.() ?? new Date();
    const since = new Date(now.getTime() - FEED_PAST_DAYS * 86_400_000);
    const [bookings, stays] = await Promise.all([
      this.feeds.bookings(link.userId, since, FEED_LIMIT),
      this.feeds.stays(link.userId, since.toISOString().slice(0, 10), FEED_LIMIT),
    ]);
    const { appUrl } = this.settings;
    return toICalendar([...bookings.map((b) => bookingEvent(b, appUrl)), ...stays.map((r) => stayEvent(r, appUrl))], {
      name: "Servo",
      now,
    });
  }
}
