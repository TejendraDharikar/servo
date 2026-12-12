export interface ServiceItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  categorySlug: string;
  description: string;
  price: number;
  durationEstimate?: string;
  rating: number;
  reviewsCount: number;
  imageUrl: string;
  providerId: string;
  providerName: string;
  providerLocation: string;
  featured?: boolean;
}
