import { ValidationError } from "../errors/validation.error.js";

export interface ServiceProps {
  id: string;
  providerId: string;
  categoryId: string;
  name: string;
  description?: string | null;
  price: number;
  durationEstimate?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type ServiceChanges = Partial<
  Pick<ServiceProps, "categoryId" | "name" | "description" | "price" | "durationEstimate" | "imageUrl" | "isActive">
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

  get durationEstimate(): string | null | undefined {
    return this.props.durationEstimate;
  }

  get imageUrl(): string | null | undefined {
    return this.props.imageUrl;
  }

  get isActive(): boolean {
    return this.props.isActive;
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
  }

  toJSON(): ServiceProps {
    return { ...this.props };
  }
}
