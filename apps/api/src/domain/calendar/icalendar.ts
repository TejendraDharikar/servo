/**
 * iCalendar files (RFC 5545), the format every calendar app imports and subscribes to.
 * Times are written in UTC; stays are whole days.
 */

export interface CalendarEvent {
  /** Stays the same for the same booking or stay, so a calendar updates it instead of adding a copy. */
  uid: string;
  summary: string;
  description?: string;
  location?: string;
  url?: string;
  /** A timed event, or whole days ("YYYY-MM-DD"; `end` is the day after the last one). */
  when: { start: Date; end: Date } | { firstDay: string; dayAfter: string };
}

const utc = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const day = (date: string) => date.replace(/-/g, "");

/** Text values escape backslashes, semicolons, commas and line breaks. */
function text(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 bytes continue on the next line after a space, without splitting a character. */
function fold(line: string): string {
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** A calendar file with these events. `name` is what calendar apps call a subscribed calendar. */
export function toICalendar(events: readonly CalendarEvent[], { name, now = new Date() }: { name?: string; now?: Date } = {}): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Servo//Servo calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  if (name) lines.push(`X-WR-CALNAME:${text(name)}`, `NAME:${text(name)}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H");
  for (const event of events) {
    lines.push("BEGIN:VEVENT", `UID:${event.uid}`, `DTSTAMP:${utc(now)}`);
    if ("start" in event.when) {
      lines.push(`DTSTART:${utc(event.when.start)}`, `DTEND:${utc(event.when.end)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${day(event.when.firstDay)}`, `DTEND;VALUE=DATE:${day(event.when.dayAfter)}`);
    }
    lines.push(`SUMMARY:${text(event.summary)}`);
    if (event.location) lines.push(`LOCATION:${text(event.location)}`);
    if (event.description) lines.push(`DESCRIPTION:${text(event.description)}`);
    if (event.url) lines.push(`URL:${event.url}`);
    lines.push("STATUS:CONFIRMED", "TRANSP:OPAQUE", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
