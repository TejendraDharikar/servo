import type { CalendarEvent } from "../../domain/calendar/icalendar.js";
import { addDays, parseCalendarDate, toCalendarString } from "../../domain/values/calendar-date.js";

/** An accepted or started job, from one side's point of view. */
export interface CalendarBooking {
  id: string;
  service: string;
  scheduledAt: Date;
  durationMinutes: number;
  address: string;
  providerName: string;
  customerName: string;
  as: "customer" | "provider";
}

/** An accepted or started stay, from one side's point of view. Dates are "YYYY-MM-DD". */
export interface CalendarStay {
  id: string;
  room: string;
  startDate: string;
  /** The move-out day. */
  endDate: string;
  address: string;
  hostName: string;
  renterName: string;
  as: "renter" | "host";
}

export function bookingEvent(b: CalendarBooking, appUrl: string): CalendarEvent {
  const url = `${appUrl}/bookings/${b.id}`;
  return {
    uid: `booking-${b.id}@servo`,
    summary: b.as === "customer" ? `${b.service} with ${b.providerName}` : `${b.service} for ${b.customerName}`,
    location: b.address,
    description: `Booked on Servo. Details and messages: ${url}`,
    url,
    when: { start: b.scheduledAt, end: new Date(b.scheduledAt.getTime() + b.durationMinutes * 60_000) },
  };
}

/** The whole stay, move-in day to move-out day. */
export function stayEvent(r: CalendarStay, appUrl: string): CalendarEvent {
  const url = `${appUrl}/stays/${r.id}`;
  return {
    uid: `stay-${r.id}@servo`,
    summary: r.as === "renter" ? `Stay: ${r.room}` : `${r.renterName} staying: ${r.room}`,
    location: r.address,
    description:
      r.as === "renter"
        ? `Your stay with ${r.hostName}, booked on Servo. Moving out on the last day. Details and messages: ${url}`
        : `${r.renterName}'s stay in your room, booked on Servo. Details and messages: ${url}`,
    url,
    when: { firstDay: r.startDate, dayAfter: toCalendarString(addDays(parseCalendarDate(r.endDate)!, 1)) },
  };
}
