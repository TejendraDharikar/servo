import type { BookingQueryService } from "../../ports/booking-query.port.js";
import type { RentalQueryService } from "../../ports/rental-query.port.js";
import type { ReminderRepository } from "../../ports/reminder-repository.port.js";
import type { Notifications } from "../../notifications/notifier.js";
import { JOB_REMINDER_LEAD_MS, reminderWindows } from "../../../domain/reminders/reminder-rules.js";
import { reviewDeadline } from "../../../domain/entities/rental-request.entity.js";
import { NO_SHOW_NUDGE_AFTER_MS, NO_SHOW_REPORT_DAYS, noShowReportClosesAt } from "../../../domain/bookings/no-show-rules.js";

export interface ReminderResult {
  jobReminders: number;
  moveInReminders: number;
  jobReviewNudges: number;
  noShowNudges: number;
  stayReviewNudges: number;
}

/**
 * Emails what's due: the day-before reminder for jobs and move-ins, one review reminder a few
 * days after a job or stay for whoever hasn't reviewed it, and a day after an accepted job that
 * was never started, a question to the provider: did it happen? Run hourly; each goes out once.
 */
export class SendReminders {
  constructor(
    private readonly reminders: ReminderRepository,
    private readonly bookings: BookingQueryService,
    private readonly rentals: RentalQueryService,
    private readonly notifications: Notifications,
    private readonly timeZone: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(): Promise<ReminderResult> {
    const now = this.now();
    const due = reminderWindows(now, this.timeZone);
    const result: ReminderResult = {
      jobReminders: 0,
      moveInReminders: 0,
      jobReviewNudges: 0,
      noShowNudges: 0,
      stayReviewNudges: 0,
    };

    for (const id of await this.reminders.claimJobReminders(due.jobs, JOB_REMINDER_LEAD_MS, now)) {
      const booking = await this.bookings.getById(id);
      if (!booking) continue;
      this.notifications.jobReminder(booking);
      result.jobReminders++;
    }

    if (due.moveIn) {
      for (const id of await this.reminders.claimMoveInReminders(due.moveIn.day, due.moveIn.requestedBefore, now)) {
        const stay = await this.rentals.getRental(id);
        if (!stay) continue;
        this.notifications.moveInReminder(stay);
        result.moveInReminders++;
      }
    }

    for (const id of await this.reminders.claimJobReviewNudges(due.reviews, now)) {
      const booking = await this.bookings.getById(id);
      if (!booking) continue;
      this.notifications.jobReviewNudge(booking);
      result.jobReviewNudges++;
    }

    // Jobs that started a day ago or more, while a no-show can still be reported.
    const started = {
      from: new Date(now.getTime() - NO_SHOW_REPORT_DAYS * 86_400_000),
      to: new Date(now.getTime() - NO_SHOW_NUDGE_AFTER_MS),
    };
    for (const id of await this.reminders.claimNoShowNudges(started, now)) {
      const booking = await this.bookings.getById(id);
      if (!booking) continue;
      this.notifications.noShowNudge(booking, noShowReportClosesAt(new Date(booking.scheduledAt)));
      result.noShowNudges++;
    }

    for (const claimed of await this.reminders.claimStayReviewNudges(due.reviews, now)) {
      const stay = await this.rentals.getRental(claimed.id);
      if (!stay?.endedAt) continue;
      const to = { renter: !claimed.renterReviewed, host: !claimed.hostReviewed };
      this.notifications.stayReviewNudge(stay, to, reviewDeadline(new Date(stay.endedAt)));
      result.stayReviewNudges++;
    }

    return result;
  }
}
