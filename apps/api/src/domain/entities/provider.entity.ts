import { DEFAULT_CANCELLATION_POLICY, type CancellationPolicy } from "../bookings/cancellation-rules.js";

export interface ProviderProps {
  id: string;
  userId: string;
  profession?: string | null;
  bio?: string | null;
  location?: string | null;
  avatarUrl?: string | null;
  isVerified: boolean;
  rating: number;
  /** Copied onto each new booking. */
  cancellationPolicy?: CancellationPolicy;
  createdAt: Date;
  updatedAt: Date;
}

export type ProviderProfileChanges = Partial<
  Pick<ProviderProps, "profession" | "bio" | "location" | "avatarUrl" | "cancellationPolicy">
>;

export class Provider {
  private props: ProviderProps;

  constructor(props: ProviderProps) {
    this.props = { ...props };
  }

  get id(): string {
    return this.props.id;
  }

  get userId(): string {
    return this.props.userId;
  }

  get profession(): string | null | undefined {
    return this.props.profession;
  }

  get bio(): string | null | undefined {
    return this.props.bio;
  }

  get location(): string | null | undefined {
    return this.props.location;
  }

  get avatarUrl(): string | null | undefined {
    return this.props.avatarUrl;
  }

  get isVerified(): boolean {
    return this.props.isVerified;
  }

  get rating(): number {
    return this.props.rating;
  }

  get cancellationPolicy(): CancellationPolicy {
    return this.props.cancellationPolicy ?? DEFAULT_CANCELLATION_POLICY;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  updateProfile(changes: ProviderProfileChanges): void {
    const defined = Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    ) as ProviderProfileChanges;
    this.props = { ...this.props, ...defined, updatedAt: new Date() };
  }

  toJSON(): ProviderProps {
    return { ...this.props };
  }
}
