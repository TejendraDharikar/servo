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

// ---------- Room rentals ----------

export const StayType = {
  MONTHLY: "MONTHLY",
  NIGHTLY: "NIGHTLY",
} as const;
export type StayType = (typeof StayType)[keyof typeof StayType];

export const RoomType = {
  PRIVATE_ROOM: "PRIVATE_ROOM",
  SHARED_ROOM: "SHARED_ROOM",
  ENTIRE_PLACE: "ENTIRE_PLACE",
} as const;
export type RoomType = (typeof RoomType)[keyof typeof RoomType];

export const RentalStatus = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  DECLINED: "DECLINED",
  ACTIVE: "ACTIVE",
  ENDED: "ENDED",
  CANCELLED: "CANCELLED",
} as const;
export type RentalStatus = (typeof RentalStatus)[keyof typeof RentalStatus];

/** The signed-in user's host profile. Any account can become a host. */
export type HostProfileDto = {
  id: string;
  about: string;
  /** The account's phone number; shared with renters once their request is accepted. */
  phone: string;
  isVerified: boolean;
  listingsCount: number;
  createdAt: string;
};

export type UpsertHostProfileRequest = {
  about: string;
  phone: string;
};

/** A host as renters see them before a request is accepted (no contact details). */
export type PublicHostDto = {
  id: string;
  name: string;
  about: string;
  isVerified: boolean;
  /** When the host's Servo account was created. */
  memberSince: string;
};

/** A listing as anyone can see it. The exact address is left out. */
export type RoomListingDto = {
  id: string;
  title: string;
  description: string;
  area: string;
  roomType: RoomType;
  stayType: StayType;
  /** Per month (MONTHLY) or per night (NIGHTLY). */
  price: number;
  deposit: number | null;
  /** "YYYY-MM-DD" */
  availableFrom: string;
  /** Months (MONTHLY) or nights (NIGHTLY). */
  minStay: number;
  furnished: boolean;
  houseRules: string | null;
  photoUrl: string | null;
  isActive: boolean;
  host: PublicHostDto;
  createdAt: string;
};

/** A listing as its host sees it. */
export type HostListingDto = RoomListingDto & {
  address: string;
  pendingRequests: number;
};

export type CreateListingRequest = {
  title: string;
  description: string;
  area: string;
  address: string;
  roomType: RoomType;
  stayType: StayType;
  price: number;
  deposit?: number | null;
  /** "YYYY-MM-DD" */
  availableFrom: string;
  minStay: number;
  furnished?: boolean;
  houseRules?: string | null;
  photoUrl?: string | null;
};

export type UpdateListingRequest = Partial<CreateListingRequest> & { isActive?: boolean };

export type ListingSort = "newest" | "price-asc" | "price-desc";

export type SearchListingsQuery = {
  area?: string;
  stayType?: StayType;
  roomType?: RoomType;
  minPrice?: number;
  maxPrice?: number;
  /** "YYYY-MM-DD": only rooms available by this day. */
  moveIn?: string;
  furnished?: boolean;
  sort?: ListingSort;
  page?: number;
  limit?: number;
};

export type RentalAction = "accept" | "decline" | "start" | "end" | "cancel";

export type RentalDto = {
  id: string;
  status: RentalStatus;
  stayType: StayType;
  /** "YYYY-MM-DD" move-in day */
  startDate: string;
  /** "YYYY-MM-DD" move-out day */
  endDate: string;
  /** Number of months (MONTHLY) or nights (NIGHTLY). */
  units: number;
  /** Price per month or night when requested. */
  price: number;
  total: number;
  message: string | null;
  listing: {
    id: string;
    title: string;
    area: string;
    roomType: RoomType;
    photoUrl: string | null;
    deposit: number | null;
  };
  /** Shown to the renter only once the host accepts; always shown to the host. */
  address: string | null;
  host: { id: string; name: string; phone: string | null };
  renter: { id: string; name: string; phone: string | null };
  /** Which side the signed-in user is on. */
  viewerRole: "renter" | "host";
  allowedActions: RentalAction[];
  createdAt: string;
  updatedAt: string;
};

export type CreateRentalRequest = {
  listingId: string;
  /** "YYYY-MM-DD" */
  startDate: string;
  /** "YYYY-MM-DD"; for monthly rooms, a whole number of months after startDate. */
  endDate: string;
  message?: string | null;
};

export type RentalScope = "upcoming" | "past" | "all";

export type ListRentalsQuery = {
  /** renter: stays I asked for (default). host: requests for my rooms. */
  as?: "renter" | "host";
  scope?: RentalScope;
  page?: number;
  limit?: number;
};

export type UpdateRentalRequest = {
  action: RentalAction;
};
