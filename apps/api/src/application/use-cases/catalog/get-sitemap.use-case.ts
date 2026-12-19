import type { SitemapDto } from "@servo/contracts";
import type { CatalogQueryService } from "../../ports/catalog-query.port.js";

/** A sitemap file holds at most 50,000 links; this keeps well under it. */
export const SITEMAP_LIMIT = 20_000;

export class GetSitemap {
  constructor(private readonly catalog: CatalogQueryService) {}

  execute(): Promise<SitemapDto> {
    return this.catalog.getSitemap(SITEMAP_LIMIT);
  }
}
