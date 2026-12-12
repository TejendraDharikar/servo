import { ValidationError } from "../errors/validation.error.js";

export interface ReviewProps {
  id: string;
  customerId: string;
  providerId: string;
  bookingId: string;
  rating: number;
  comment?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Review {
  constructor(private readonly props: ReviewProps) {
    this.validate();
  }

  get id(): string {
    return this.props.id;
  }

  get customerId(): string {
    return this.props.customerId;
  }

  get providerId(): string {
    return this.props.providerId;
  }

  get bookingId(): string {
    return this.props.bookingId;
  }

  get rating(): number {
    return this.props.rating;
  }

  get comment(): string | null | undefined {
    return this.props.comment;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  private validate(): void {
    if (!Number.isInteger(this.props.rating) || this.props.rating < 1 || this.props.rating > 5) {
      throw new ValidationError("Review rating must be an integer between 1 and 5.");
    }
  }

  toJSON(): ReviewProps {
    return { ...this.props };
  }
}
