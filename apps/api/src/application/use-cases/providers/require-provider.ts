import type { ProviderRepository } from "../../ports/provider-repository.port.js";
import type { Provider } from "../../../domain/entities/provider.entity.js";
import { ForbiddenError } from "../../../domain/errors/forbidden.error.js";

/** Loads the provider profile owned by a user, or fails if the user is not a provider. */
export async function requireProviderForUser(
  providers: ProviderRepository,
  userId: string,
): Promise<Provider> {
  const provider = await providers.findByUserId(userId);
  if (!provider) {
    throw new ForbiddenError("Only service providers can perform this action.");
  }
  return provider;
}
