import { UserRole } from "../enums/user-role.enum.js";
import { ValidationError } from "../errors/validation.error.js";

export interface UserProps {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  phone?: string | null;
  role: UserRole;
  /** Raised to sign the account out everywhere. */
  sessionVersion?: number;
  deletedAt?: Date | null;
  /** When they opened the "confirm your email" link. */
  emailVerifiedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class User {
  constructor(private readonly props: UserProps) {
    this.validate();
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get email(): string {
    return this.props.email;
  }

  get passwordHash(): string {
    return this.props.passwordHash;
  }

  get phone(): string | null | undefined {
    return this.props.phone;
  }

  get role(): UserRole {
    return this.props.role;
  }

  get sessionVersion(): number {
    return this.props.sessionVersion ?? 0;
  }

  get isEmailVerified(): boolean {
    return Boolean(this.props.emailVerifiedAt);
  }

  get isDeleted(): boolean {
    return Boolean(this.props.deletedAt);
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  private validate(): void {
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new ValidationError("User name cannot be empty.");
    }
    if (!this.props.email || !this.props.email.includes("@")) {
      throw new ValidationError("User must have a valid email address.");
    }
  }

  toJSON(): UserProps {
    return { ...this.props };
  }
}
