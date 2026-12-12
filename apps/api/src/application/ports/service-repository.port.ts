import type { Service } from "../../domain/entities/service.entity.js";

export interface ServiceRepository {
  findById(id: string): Promise<Service | null>;
  /** Persisting a service also refreshes its provider's starting price. */
  create(service: Service): Promise<Service>;
  update(service: Service): Promise<Service>;
  delete(id: string): Promise<void>;
  hasBookings(id: string): Promise<boolean>;
}
