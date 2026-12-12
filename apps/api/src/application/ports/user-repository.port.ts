import type { User } from "../../domain/entities/user.entity.js";

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  /** Persists the user. Users with the PROVIDER role also get an empty provider profile. */
  create(user: User): Promise<User>;
  update(user: User): Promise<User>;
  delete(id: string): Promise<void>;
}
