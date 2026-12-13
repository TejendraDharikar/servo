import type { Provider } from "../../domain/entities/provider.entity.js";

export interface ProviderRepository {
  findById(id: string): Promise<Provider | null>;
  findByUserId(userId: string): Promise<Provider | null>;
  update(provider: Provider): Promise<Provider>;
}
