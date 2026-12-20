import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import type {
  ChangeCalendarFeed,
  GetBookingCalendar,
  GetCalendarFeed,
  GetCalendarFeedSettings,
  GetStayCalendar,
} from "../../application/use-cases/calendar/calendar.use-cases.js";
import { UnauthorizedError } from "../../domain/errors/unauthorized.error.js";
import { sendSuccess } from "../responses/api-response.helper.js";

interface CalendarControllerDependencies {
  getBookingCalendar: GetBookingCalendar;
  getStayCalendar: GetStayCalendar;
  getCalendarFeedSettings: GetCalendarFeedSettings;
  changeCalendarFeed: ChangeCalendarFeed;
  getCalendarFeed: GetCalendarFeed;
}

const idSchema = z.object({ id: z.string().trim().min(1).max(100) });
const changeSchema = z.object({ action: z.enum(["on", "reset", "off"]) });
const feedSchema = z.object({ file: z.string().min(1).max(300) });

function userId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth.sub;
}

type Handler = (req: Request, res: Response) => Promise<void>;
const handle =
  (fn: Handler) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await fn(req, res);
    } catch (error) {
      next(error);
    }
  };

function sendCalendar(res: Response, body: string, download?: string): void {
  res.setHeader("Content-Type", "text/calendar; charset=utf-8");
  if (download) {
    res.setHeader("Content-Disposition", `attachment; filename="${download}"`);
    res.setHeader("Cache-Control", "private, no-store");
  } else {
    // Calendar apps poll; a few minutes old is fine, and nothing in between may keep it.
    res.setHeader("Cache-Control", "private, max-age=300");
  }
  res.send(body);
}

export class CalendarController {
  constructor(private readonly deps: CalendarControllerDependencies) {}

  booking = handle(async (req, res) => {
    const { id } = idSchema.parse(req.params);
    const body = await this.deps.getBookingCalendar.execute({ userId: userId(req), bookingId: id });
    sendCalendar(res, body, "servo-booking.ics");
  });

  stay = handle(async (req, res) => {
    const { id } = idSchema.parse(req.params);
    const body = await this.deps.getStayCalendar.execute({ userId: userId(req), rentalId: id });
    sendCalendar(res, body, "servo-stay.ics");
  });

  feedSettings = handle(async (req, res) => {
    sendSuccess(res, { data: await this.deps.getCalendarFeedSettings.execute({ userId: userId(req) }) });
  });

  changeFeed = handle(async (req, res) => {
    const { action } = changeSchema.parse(req.body);
    const data = await this.deps.changeCalendarFeed.execute({ userId: userId(req), action });
    const message = { on: "Your calendar link is ready.", reset: "Your calendar has a new link.", off: "Your calendar link is turned off." }[action];
    sendSuccess(res, { message, data });
  });

  /** No sign-in: calendar apps can't log in, so the signed link in the path is the key. */
  feed = handle(async (req, res) => {
    const { file } = feedSchema.parse(req.params);
    const token = file.endsWith(".ics") ? file.slice(0, -4) : file;
    sendCalendar(res, await this.deps.getCalendarFeed.execute({ token }));
  });
}
