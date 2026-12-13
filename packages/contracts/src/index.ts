export type ApiResponse<T> = {
  success: true;
  message?: string;
  data?: T;
};

export type ApiErrorResponse = {
  success: false;
  message: string;
  code?: string;
  details?: unknown;
};

export type HealthResponse = {
  success: boolean;
  message: string;
  details?: {
    status: "ok" | "error";
    timestamp: string;
    uptime?: number;
    database?: "connected" | "disconnected";
  };
};

export const UserRole = {
  CUSTOMER: "CUSTOMER",
  PROVIDER: "PROVIDER",
  ADMIN: "ADMIN",
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const BookingStatus = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  REJECTED: "REJECTED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const;

export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

// ---------- Auth ----------

export type RegisterRequest = {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role?: Extract<UserRole, "CUSTOMER" | "PROVIDER">;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  createdAt: string;
};

export type AuthResponse = {
  user: AuthUser;
};

// ---------- Pagination ----------

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

// ---------- Catalog: categories, services, providers ----------

export type CategoryDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconName: string | null;
  serviceCount: number;
};

export type CategoryRef = Pick<CategoryDto, "id" | "name" | "slug">;

export type ServiceProviderRef = {
  id: string;
  name: string;
  location: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
};

export type ServiceDto = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  durationEstimate: string | null;
  imageUrl: string | null;
  isActive: boolean;
  rating: number;
  reviewsCount: number;
  category: CategoryRef;
  provider: ServiceProviderRef;
  createdAt: string;
};

export type ProviderSummaryDto = {
  id: string;
  name: string;
  profession: string | null;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  isVerified: boolean;
  rating: number;
  reviewsCount: number;
  completedJobs: number;
  startingPrice: number | null;
  servicesOffered: string[];
  categories: CategoryRef[];
};

export type ProviderReviewDto = {
  id: string;
  rating: number;
  comment: string | null;
  customerName: string;
  serviceName: string;
  createdAt: string;
};

export type ListProviderReviewsQuery = {
  page?: number;
  limit?: number;
};

export type ProviderDetailDto = ProviderSummaryDto & {
  services: ServiceDto[];
  recentReviews: ProviderReviewDto[];
  memberSince: string;
};

export type ServiceSort = "rating" | "popular" | "price-asc" | "price-desc" | "newest";
export type ProviderSort = "rating" | "reviews" | "jobs" | "price-asc";

export type ListServicesQuery = {
  query?: string;
  category?: string;
  providerId?: string;
  location?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: ServiceSort;
  page?: number;
  limit?: number;
};

export type ListProvidersQuery = {
  query?: string;
  category?: string;
  location?: string;
  maxPrice?: number;
  minRating?: number;
  verified?: boolean;
  sort?: ProviderSort;
  page?: number;
  limit?: number;
};

export type CreateServiceRequest = {
  categoryId: string;
  name: string;
  description?: string | null;
  price: number;
  durationEstimate?: string | null;
  imageUrl?: string | null;
};

export type UpdateServiceRequest = Partial<CreateServiceRequest> & {
  isActive?: boolean;
};

export type UpdateProviderProfileRequest = {
  profession?: string | null;
  bio?: string | null;
  location?: string | null;
  avatarUrl?: string | null;
};

// ---------- Bookings ----------

export type BookingAction = "accept" | "reject" | "start" | "complete" | "cancel";

export type BookingDto = {
  id: string;
  status: BookingStatus;
  scheduledAt: string;
  address: string;
  details: string | null;
  /** Price agreed when the booking was made. */
  price: number;
  service: { id: string; name: string; imageUrl: string | null; category: CategoryRef };
  provider: { id: string; name: string; avatarUrl: string | null; location: string | null };
  customer: { id: string; name: string; phone: string | null };
  /** What the signed-in user may do next. */
  allowedActions: BookingAction[];
  /** The customer's review, once they have left one. */
  review: BookingReviewDto | null;
  /** True when the signed-in user is the customer and may review this booking now. */
  canReview: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BookingReviewDto = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
};

export type CreateReviewRequest = {
  /** Whole stars, 1 to 5. */
  rating: number;
  comment?: string | null;
};

export type CreateBookingRequest = {
  serviceId: string;
  /** ISO 8601 date-time; must be in the future. */
  scheduledAt: string;
  address: string;
  details?: string | null;
};

export type BookingScope = "upcoming" | "past" | "all";

export type ListBookingsQuery = {
  status?: BookingStatus;
  scope?: BookingScope;
  page?: number;
  limit?: number;
};

export type UpdateBookingRequest = {
  action: BookingAction;
};
