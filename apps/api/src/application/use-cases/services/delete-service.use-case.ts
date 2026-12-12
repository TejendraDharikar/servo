import type { UseCase } from "../../common/use-case.interface.js";
import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { ServiceRepository } from "../../ports/service-repository.port.js";
import { ConflictError } from "../../../domain/errors/conflict.error.js";
import { NotFoundError } from "../../../domain/errors/not-found.error.js";
import { requireProviderForUser } from "../providers/require-provider.js";

export interface DeleteServiceInput {
  userId: string;
  serviceId: string;
}

export interface DeleteServiceUseCase extends UseCase<DeleteServiceInput, void> {}

export class DeleteService implements DeleteServiceUseCase {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly services: ServiceRepository,
  ) {}

  async execute({ userId, serviceId }: DeleteServiceInput): Promise<void> {
    const provider = await requireProviderForUser(this.providers, userId);
    const service = await this.services.findById(serviceId);

    if (!service || !service.isOwnedBy(provider.id)) {
      throw new NotFoundError("Service");
    }

    // Bookings keep a reference to the service, so it can only be hidden, not removed.
    if (await this.services.hasBookings(service.id)) {
      throw new ConflictError(
        "This service has bookings and can't be deleted. Deactivate it instead (set isActive to false).",
      );
    }

    await this.services.delete(service.id);
  }
}
