export interface ProviderItem {
  id: string;
  name: string;
  profession: string;
  bio: string;
  avatarUrl: string;
  location: string;
  rating: number;
  reviewsCount: number;
  completedJobs: number;
  startingPrice: number;
  isVerified: boolean;
  badges: string[];
  servicesOffered: string[];
  responseTime?: string;
  featured?: boolean;
}
