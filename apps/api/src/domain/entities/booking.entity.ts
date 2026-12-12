import { BookingStatus } from "../enums/booking-status.enum.js";
import { ValidationError } from "../errors/validation.error.js";

export interface BookingProps {
  id: string;
  customerId: string;
  providerId: string;
  serviceId: string;
  scheduledAt: Date;
  address: string;
  details?: string | null;
  status: BookingStatus;
  createdAt: Date;
  updatedAt: Date;
}

export class Booking {
  private _status: BookingStatus;
  private _updatedAt: Date;

  constructor(private readonly props: BookingProps) {
    this._status = props.status;
    this._updatedAt = props.updatedAt;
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

  get serviceId(): string {
    return this.props.serviceId;
  }

  get scheduledAt(): Date {
    return this.props.scheduledAt;
  }

  get address(): string {
    return this.props.address;
  }

  get details(): string | null | undefined {
    return this.props.details;
  }

  get status(): BookingStatus {
    return this._status;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  accept(): void {
    if (this._status !== BookingStatus.PENDING) {
      throw new ValidationError(`Cannot accept booking in state '${this._status}'.`);
    }
    this._status = BookingStatus.ACCEPTED;
    this._updatedAt = new Date();
  }

  reject(): void {
    if (this._status !== BookingStatus.PENDING) {
      throw new ValidationError(`Cannot reject booking in state '${this._status}'.`);
    }
    this._status = BookingStatus.REJECTED;
    this._updatedAt = new Date();
  }

  start(): void {
    if (this._status !== BookingStatus.ACCEPTED) {
      throw new ValidationError(`Cannot start booking in state '${this._status}'.`);
    }
    this._status = BookingStatus.IN_PROGRESS;
    this._updatedAt = new Date();
  }

  complete(): void {
    if (this._status !== BookingStatus.IN_PROGRESS) {
      throw new ValidationError(`Cannot complete booking in state '${this._status}'.`);
    }
    this._status = BookingStatus.COMPLETED;
    this._updatedAt = new Date();
  }

  cancel(): void {
    if (this._status === BookingStatus.COMPLETED || this._status === BookingStatus.CANCELLED) {
      throw new ValidationError(`Cannot cancel booking in state '${this._status}'.`);
    }
    this._status = BookingStatus.CANCELLED;
    this._updatedAt = new Date();
  }

  private validate(): void {
    if (!this.props.address || this.props.address.trim().length === 0) {
      throw new ValidationError("Booking address cannot be empty.");
    }
  }

  toJSON(): BookingProps {
    return {
      ...this.props,
      status: this._status,
      updatedAt: this._updatedAt,
    };
  }
}
