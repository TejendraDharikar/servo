import { ForbiddenError } from "../errors/forbidden.error.js";
import { ValidationError } from "../errors/validation.error.js";

export const REPORT_REASONS = ["SCAM", "MISLEADING", "UNSAFE", "DISCRIMINATION", "INAPPROPRIATE", "OTHER"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_DETAILS_MAX_LENGTH = 1000;

/** Open reports from this many different people put a room on the "look at this first" list. */
export const REPORTS_NEEDING_ATTENTION = 3;

export interface ListingReportProps {
  id: string;
  listingId: string;
  reporterId: string;
  reason: ReportReason;
  details: string | null;
  createdAt: Date;
}

export interface FileReportInput {
  id: string;
  listing: { id: string; hostUserId: string };
  reporterId: string;
  reason: ReportReason;
  details?: string | null;
  now?: Date;
}

/** Someone flagging a room for review. */
export class ListingReport {
  private constructor(private readonly props: ListingReportProps) {}

  static file({ id, listing, reporterId, reason, details, now = new Date() }: FileReportInput): ListingReport {
    if (listing.hostUserId === reporterId) throw new ForbiddenError("You can't report your own room.");
    if (!REPORT_REASONS.includes(reason)) throw new ValidationError("Choose a reason.");
    const text = details?.trim() || null;
    if (reason === "OTHER" && (!text || text.length < 10)) {
      throw new ValidationError("Tell us what's wrong (at least 10 characters).");
    }
    if (text && text.length > REPORT_DETAILS_MAX_LENGTH) {
      throw new ValidationError(`Keep it under ${REPORT_DETAILS_MAX_LENGTH} characters.`);
    }
    return new ListingReport({ id, listingId: listing.id, reporterId, reason, details: text, createdAt: now });
  }

  get listingId(): string {
    return this.props.listingId;
  }

  toJSON(): ListingReportProps {
    return { ...this.props };
  }
}
