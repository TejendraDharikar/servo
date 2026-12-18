/** Cache tag on a provider's public profile data (see app/providers/[id]/page.tsx). */
export const providerTag = (providerId: string) => `provider:${providerId}`;

/** Cache tag on the public category list (the home page's categories section). */
export const categoriesTag = "categories";
