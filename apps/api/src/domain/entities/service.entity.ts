import { ValidationError } from "../errors/validation.error.js";
import { assertValidJobLength, normalizeWeeklyHours, type DayHours } from "../scheduling/availability.js";

export interface ServiceProps {
  id: string;
  providerId: string;
  categoryId: string;
  name: string;
  description?: string | null;
  price: number;
  /** How long a job takes; bookings hold the provider's time for this long. */
  durationMinutes: number;
  imageUrl?: string | null;
  isActive: boolean;
  /** When it can be booked (inside the provider's own hours); null: whenever they work. */
  hours: DayHours[] | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ServiceChanges = Partial<
  Pick<ServiceProps, "categoryId" | "name" | "description" | "price" | "durationMinutes" | "imageUrl" | "isActive" | "hours">
>;

export class Service {
  private props: ServiceProps;

  constructor(props: ServiceProps) {
    this.props = { ...props };
    this.validate();
  }

  get id(): string {
    return this.props.id;
  }

  get providerId(): string {
    return this.props.providerId;
  }

  get categoryId(): string {
    return this.props.categoryId;
  }

  get name(): string {
    return this.props.name;
  }

  get description(): string | null | undefined {
    return this.props.description;
  }

  get price(): number {
    return this.props.price;
  }

  get durationMinutes(): number {
    return this.props.durationMinutes;
  }

  get imageUrl(): string | null | undefined {
    return this.props.imageUrl;
  }

  get isActive(): boolean {
    return this.props.isActive;
  }

  get hours(): DayHours[] | null {
    return this.props.hours;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  isOwnedBy(providerId: string): boolean {
    return this.props.providerId === providerId;
  }

  update(changes: ServiceChanges): void {
    const defined = Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    ) as ServiceChanges;
    this.props = { ...this.props, ...defined, updatedAt: new Date() };
    this.validate();
  }

  private validate(): void {
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new ValidationError("Service name cannot be empty.");
    }
    if (!Number.isFinite(this.props.price) || this.props.price < 0) {
      throw new ValidationError("Service price cannot be negative.");
    }
    if (!this.props.categoryId) {
      throw new ValidationError("Service must belong to a category.");
    }
    assertValidJobLength(this.props.durationMinutes);
    if (this.props.hours !== null) {
      this.props.hours = normalizeWeeklyHours(this.props.hours);
      if (this.props.hours.length === 0) {
        throw new ValidationError("Choose at least one time for this service, or offer it whenever you work.");
      }
      if (!this.props.hours.some((h) => h.endMinute - h.startMinute >= this.props.durationMinutes)) {
        throw new ValidationError("None of those times is long enough for one job. Make one longer, or the job shorter.");
      }
    }
  }

  toJSON(): ServiceProps {
    return { ...this.props, hours: this.props.hours && this.props.hours.map((h) => ({ ...h })) };
  }
}
