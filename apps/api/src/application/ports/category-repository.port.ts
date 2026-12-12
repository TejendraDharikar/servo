export interface CategoryRepository {
  exists(id: string): Promise<boolean>;
}
