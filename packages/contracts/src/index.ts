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
  /** One side reported that the other didn't turn up for the accepted job. */
  NO_SHOW: "NO_SHOW",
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

/** Emails a link to choose a new password, if an account uses the email. */
export type ForgotPasswordRequest = {
  email: string;
};

/** `token` comes from the emailed link. */
export type ResetPasswordRequest = {
  token: string;
  password: string;
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  /** Opened the link we emailed at sign-up. Needed to publish services or list rooms. */
  emailVerified: boolean;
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

/** Icons an admin can give a category. The web app has a picture for each; anything else shows a wrench. */
export const CATEGORY_ICONS = [
  "Sparkles",
  "Wrench",
  "Zap",
  "Paintbrush",
  "Tv",
  "Truck",
  "Hammer",
  "Droplets",
  "Leaf",
  "Bug",
  "Snowflake",
  "KeyRound",
  "Shirt",
  "Scissors",
  "PawPrint",
  "Baby",
  "Car",
  "Laptop",
  "Camera",
  "BookOpen",
  "Dumbbell",
  "House",
  "Sofa",
  "Utensils",
] as const;
export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

export type ServiceProviderRef = {
  id: string;
  name: string;
  location: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  cancellationPolicy: CancellationPolicy;
};

// ---------- Cancellation policies ----------

/** How long before a job an accepted booking can be cancelled without it counting as late. */
export type CancellationPolicy = "FLEXIBLE" | "STANDARD" | "STRICT";

/** What each policy means, for people. The API holds the same numbers. */
export const CANCELLATION_POLICY_INFO: Record<CancellationPolicy, { label: string; hours: number; description: string }> = {
  FLEXIBLE: { label: "Flexible", hours: 4, description: "Free cancellation until 4 hours before the job." },
  STANDARD: { label: "Standard", hours: 24, description: "Free cancellation until 24 hours before the job." },
  STRICT: { label: "Strict", hours: 48, description: "Free cancellation until 48 hours before the job." },
};

export type ServiceDto = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  /** How long a job takes; a booking holds the provider's time for this long. */
  durationMinutes: number;
  imageUrl: string | null;
  isActive: boolean;
  /**
   * When this service can be booked, or null for whenever the provider works. It only
   * narrows the provider's own hours: a job must fit both.
   */
  hours: DayHoursDto[] | null;
  rating: number;
  reviewsCount: number;
  category: CategoryRef;
  /**
   * In search results only: the first time it can be booked, within the dates searched (or the
   * next 14 days); null when there's none. Left out elsewhere.
   */
  nextAvailableAt?: string | null;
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
  cancellationPolicy: CancellationPolicy;
};

export type ProviderReviewDto = {
  id: string;
  rating: number;
  comment: string | null;
  customerName: string;
  serviceName: string;
  createdAt: string;
  /** When the customer last changed it; null if never. */
  editedAt: string | null;
  /** The provider's public reply, and when they wrote it. */
  reply: string | null;
  repliedAt: string | null;
};

/** Real numbers and reviews for the home page. */
export type HighlightsDto = {
  /** Average of all service reviews, 0 when there are none. */
  averageRating: number;
  reviewsCount: number;
  completedJobs: number;
  /** Providers with at least one active service. */
  providersCount: number;
  /** Rooms anyone can find and request right now. */
  roomsCount: number;
  /** Recent 4–5 star reviews with a comment; customer names shortened ("Priya R."). */
  recentReviews: (ProviderReviewDto & { providerId: string; providerName: string })[];
};

export type ListProviderReviewsQuery = {
  page?: number;
  limit?: number;
};

export type ProviderDetailDto = ProviderSummaryDto & {
  services: ServiceDto[];
  recentReviews: ProviderReviewDto[];
  memberSince: string;
  /** Accepted jobs the provider cancelled late in the last 12 months. */
  lateCancellations: number;
  /** Jobs this provider didn't turn up for in the last 12 months, as reported by customers. */
  noShows: NoShowCountDto;
};

/** Public pages that change with the data, for the web app's sitemap.xml. */
export type SitemapDto = {
  /** Pros customers can find: they have at least one active service. */
  providers: { id: string; updatedAt: string }[];
  /** Rooms anyone can see. */
  rooms: { id: string; updatedAt: string }[];
};

export type ServiceSort = "rating" | "popular" | "price-asc" | "price-desc" | "newest" | "soonest";
export type ProviderSort = "rating" | "reviews" | "jobs" | "price-asc";

/** How far ahead search looks for free times, in days (today included). */
export const SEARCH_AVAILABILITY_DAYS = 14;

/**
 * Filters search shares between services and pros: when they're free, how flexible their
 * cancellation policy is, and whether they've been reliable.
 */
export type SearchTrustFilters = {
  /** Only those with a free start time from this day ("YYYY-MM-DD", today or later)... */
  availableFrom?: string;
  /** ...to this day, both included; the same as availableFrom if left out. At most 14 days. */
  availableTo?: string;
  /** Only pros whose policy is this one or more flexible: FLEXIBLE, or STANDARD (Flexible or Standard). */
  cancellation?: CancellationPolicy;
  /** Only pros with no late cancellations and no undisputed no-shows in the last 12 months. */
  reliable?: boolean;
};

export type ListServicesQuery = SearchTrustFilters & {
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

export type ListProvidersQuery = SearchTrustFilters & {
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
  /** Whole quarter hours, 30 minutes to 10 hours. Defaults to 120. */
  durationMinutes?: number;
  imageUrl?: string | null;
  /** Only these times (inside the provider's hours); null or left out: whenever they work. */
  hours?: DayHoursDto[] | null;
};

export type UpdateServiceRequest = Partial<CreateServiceRequest> & {
  isActive?: boolean;
};

export type UpdateProviderProfileRequest = {
  profession?: string | null;
  bio?: string | null;
  location?: string | null;
  avatarUrl?: string | null;
  cancellationPolicy?: CancellationPolicy;
};

// ---------- Bookings ----------

export type BookingAction = "accept" | "reject" | "start" | "complete" | "cancel" | "no-show";

/** Which side of a booking someone is on. */
export type BookingSide = "customer" | "provider";

/** What the other side can do with a request for a new time; the one who asked can withdraw it. */
export type TimeChangeAction = "accept" | "decline" | "withdraw";

/** A request for a new time, waiting for the other side. The booking keeps its time until then. */
export type BookingTimeChangeDto = {
  id: string;
  /** The booking's time when this was asked for. */
  fromAt: string;
  /** The time asked for. */
  toAt: string;
  proposedBy: BookingSide;
  createdAt: string;
  /** False once the time asked for is too close (or the job is): it can only be declined or withdrawn. */
  stillPossible: boolean;
};

/** One earlier move of a booking. */
export type BookingMoveDto = {
  from: string;
  to: string;
  /** Who asked for the new time (the other side agreed, except for a customer moving a pending request). */
  by: BookingSide;
  at: string;
};

export type BookingDto = {
  id: string;
  status: BookingStatus;
  scheduledAt: string;
  address: string;
  details: string | null;
  /** Price agreed when the booking was made. */
  price: number;
  /** Job length when the booking was made; the provider is busy from scheduledAt for this long. */
  durationMinutes: number;
  service: { id: string; name: string; imageUrl: string | null; category: CategoryRef };
  provider: { id: string; name: string; avatarUrl: string | null; location: string | null };
  customer: { id: string; name: string; phone: string | null };
  /** What the signed-in user may do next. */
  allowedActions: BookingAction[];
  /** The customer's review, once they have left one. */
  review: BookingReviewDto | null;
  /** True when the signed-in user is the customer and may review this booking now. */
  canReview: boolean;
  /** True when the signed-in user is the customer and may edit or delete their review. */
  canEditReview: boolean;
  /** True when the signed-in user is the provider and may reply to the review. */
  canReplyToReview: boolean;
  /** The open request for a new time, if there is one. */
  timeChange: BookingTimeChangeDto | null;
  /** True when the signed-in user may ask for a new time now (the customer of a pending request sets it directly). */
  canChangeTime: boolean;
  /** What the signed-in user may do with the open request for a new time. */
  timeChangeActions: TimeChangeAction[];
  /** Times this booking was moved from, oldest first. */
  moves: BookingMoveDto[];
  /** The cancellation window it was booked under; null for bookings made before there were policies. */
  cancelPolicy: { windowHours: number; freeUntil: string } | null;
  /** True when cancelling now would count as late, which needs a reason. */
  cancelIsLate: boolean;
  /** Who cancelled it, when and why; null unless cancelled (or cancelled before this was recorded). */
  cancellation: BookingCancellationDto | null;
  /** For the provider only: accepted jobs this customer cancelled late in the last 12 months. */
  customerLateCancellations: number | null;
  /** While accepted: when either side can report that the other didn't turn up. */
  noShowReport: { opensAt: string; closesAt: string } | null;
  /** The no-show report and any dispute; null unless one was made. */
  noShow: BookingNoShowDto | null;
  /** True when the signed-in user is the other side of a no-show report and may dispute it now. */
  canDisputeNoShow: boolean;
  /** For the provider only: jobs this customer didn't turn up for in the last 12 months. */
  customerNoShows: NoShowCountDto | null;
  /** The repeat it's part of; null for a one-off job. Either side can stop it while it's active. */
  repeat: BookingRepeatDto | null;
  createdAt: string;
  updatedAt: string;
};

export type BookingNoShowDto = {
  reportedAt: string;
  /** Who reported it: the other side is the one who didn't turn up. */
  reportedBy: BookingSide;
  note: string | null;
  disputedAt: string | null;
  /** Why the other side disputes it. */
  disputeNote: string | null;
  /** Until when the other side can dispute it. */
  disputeClosesAt: string;
};

/** No-shows in the last 12 months, and how many of them were disputed. */
export type NoShowCountDto = { total: number; disputed: number };

/** POST /bookings/:id/no-show-dispute: why the report is wrong. */
export type DisputeNoShowRequest = {
  note: string;
};

export type BookingCancellationDto = {
  at: string;
  by: BookingSide;
  reason: string | null;
  /** Cancelled once accepted, inside the window before the job. */
  late: boolean;
};

export type BookingReviewDto = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  /** When the customer last changed it; null if never. */
  editedAt: string | null;
  /** The provider's public reply, and when they wrote it. */
  reply: string | null;
  repliedAt: string | null;
};

export type CreateReviewRequest = {
  /** Whole stars, 1 to 5. */
  rating: number;
  comment?: string | null;
};

/** PATCH /bookings/:id/review: the customer's new rating and comment. */
export type UpdateReviewRequest = CreateReviewRequest;

/** PUT /bookings/:id/review/reply: the provider's public reply. */
export type ReviewReplyRequest = {
  reply: string;
};

export type CreateBookingRequest = {
  serviceId: string;
  /** ISO 8601 date-time; must be in the future. */
  scheduledAt: string;
  address: string;
  details?: string | null;
  /** Repeat it: the next request is made each time one is done or cancelled. Left out: once. */
  repeatEveryWeeks?: RepeatEveryWeeks;
};

// ---------- Repeating jobs ----------

export type RepeatEveryWeeks = 1 | 2 | 4;

export const REPEAT_OPTIONS: { weeks: RepeatEveryWeeks; label: string }[] = [
  { weeks: 1, label: "Every week" },
  { weeks: 2, label: "Every 2 weeks" },
  { weeks: 4, label: "Every 4 weeks" },
];

/** Why a repeating job stopped. */
export type RepeatEndReason =
  | "customer"
  | "provider"
  | "declined"
  | "no-show"
  | "unavailable"
  | "service-gone"
  | "account-deleted";

/** The repeat a booking is part of. */
export type BookingRepeatDto = {
  everyWeeks: RepeatEveryWeeks;
  /** False once it has stopped: no more requests are made. */
  active: boolean;
  endReason: RepeatEndReason | null;
  endedAt: string | null;
};

export type BookingScope = "upcoming" | "past" | "all";

/** Asks for a new time (or, for the customer of a pending request, sets it). */
export type ChangeBookingTimeRequest = {
  /** ISO date-time, one of the start times GET /bookings/:id/availability offers. */
  scheduledAt: string;
};

export type DecideTimeChangeRequest = {
  action: TimeChangeAction;
};

export type ListBookingsQuery = {
  status?: BookingStatus;
  scope?: BookingScope;
  page?: number;
  limit?: number;
};

export type UpdateBookingRequest = {
  action: BookingAction;
  /**
   * For "cancel", why; required when cancelling an accepted job late. For "no-show", an
   * optional note on what happened.
   */
  reason?: string;
};

// ---------- Provider availability ----------

/** Hours on one weekday, in minutes after midnight in the app's time zone. */
export type DayHoursDto = {
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
  startMinute: number;
  endMinute: number;
};

/** Days off, both included ("YYYY-MM-DD"). */
export type TimeOffDto = {
  id: string;
  startDate: string;
  endDate: string;
  note: string | null;
};

/** The signed-in provider's schedule. */
export type MyAvailabilityDto = {
  /** IANA time zone the hours are in, e.g. "Asia/Kathmandu". */
  timeZone: string;
  /** True until the provider saves their own hours; the default hours apply meanwhile. */
  usesDefaultHours: boolean;
  /** Working days only, Sunday first. */
  hours: DayHoursDto[];
  /** Upcoming and current time off, soonest first. */
  timeOff: TimeOffDto[];
};

export type SetWorkingHoursRequest = {
  /** One entry per working day; days left out are days off. */
  hours: DayHoursDto[];
};

export type AddTimeOffRequest = {
  startDate: string;
  endDate: string;
  note?: string | null;
};

/**
 * open: there are times to choose from. full: working day, but every time is taken.
 * closed: not a working day. away: the provider is on time off. past: the day has gone.
 */
export type DayAvailabilityStatus = "open" | "full" | "closed" | "away" | "past";

/** Start times a customer can book for one service on one day. */
export type ServiceAvailabilityDto = {
  date: string;
  timeZone: string;
  durationMinutes: number;
  status: DayAvailabilityStatus;
  /** ISO date-times, earliest first. */
  slots: string[];
};

// ---------- Photos ----------

export type UploadedPhotoDto = {
  /** Public address of the stored photo, to put in avatarUrl, imageUrl or photoUrl. */
  url: string;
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
  /** Set when an admin has suspended this person's hosting. */
  suspendedAt: string | null;
  suspensionReason: string | null;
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
  /** Average of published renter reviews across all the host's rooms (0 when none). */
  rating: number;
  reviewsCount: number;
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
  /** The cover: the first of `photos`, or null when there are none. */
  photoUrl: string | null;
  /** Up to MAX_ROOM_PHOTOS, in the host's order. */
  photos: string[];
  isActive: boolean;
  /** Average of this room's published renter reviews (0 when none). */
  rating: number;
  reviewsCount: number;
  host: PublicHostDto;
  createdAt: string;
  /** On a single room, for a signed-in viewer: whether they have already reported it. */
  reportedByMe?: boolean;
  /** Taken down by an admin (the room or the host's hosting). Only its host ever sees it then. */
  takenDown: boolean;
};

/** A listing as its host sees it. */
export type HostListingDto = RoomListingDto & {
  address: string;
  pendingRequests: number;
  /** Why an admin took the room down, shown to its host. */
  takenDownReason: string | null;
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
  /** Photo addresses in order, the first is the cover; at most MAX_ROOM_PHOTOS. */
  photos?: string[];
};

/** Most photos a room can have. */
export const MAX_ROOM_PHOTOS = 8;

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
  /** Deposit and house rules as listed when the stay was requested; later edits to the room don't change them. */
  deposit: number | null;
  houseRules: string | null;
  message: string | null;
  listing: {
    id: string;
    title: string;
    area: string;
    roomType: RoomType;
    photoUrl: string | null;
  };
  /** Shown to the renter only once the host accepts; always shown to the host. */
  address: string | null;
  host: { id: string; name: string; phone: string | null };
  renter: { id: string; name: string; phone: string | null };
  /** Which side the signed-in user is on. */
  viewerRole: "renter" | "host";
  allowedActions: RentalAction[];
  /** When the host ended the stay. */
  endedAt: string | null;
  /** Last moment to review, once the stay has ended. */
  reviewDeadline: string | null;
  /** True when the signed-in user may review this stay now. */
  canReview: boolean;
  /** The signed-in user's review of this stay, once written. */
  myReview: StayReviewDto | null;
  /** The other side's review, once published (both have reviewed, or the window closed). */
  theirReview: StayReviewDto | null;
  /** For the host: what other hosts said about this renter. Only on the single-stay endpoint. */
  renterReputation?: RenterReputationDto;
  createdAt: string;
  updatedAt: string;
};

export type StayReviewDto = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  /** When it becomes (or became) visible to the other side and the public. */
  publishedAt: string;
};

export type RenterReputationDto = {
  /** Average of published host reviews of this renter (0 when none). */
  rating: number;
  reviewsCount: number;
  /** Completed stays on Servo. */
  staysCount: number;
  recent: { id: string; rating: number; comment: string | null; hostName: string; publishedAt: string }[];
};

/** A renter's review of a room, as shown publicly. */
export type RoomReviewDto = {
  id: string;
  rating: number;
  comment: string | null;
  /** "Priya R." */
  authorName: string;
  /** "YYYY-MM-DD" move-in day of the stay. */
  stayedFrom: string;
  publishedAt: string;
};

export type CreateStayReviewRequest = {
  rating: number;
  comment?: string | null;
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

export const ReportReason = {
  SCAM: "SCAM",
  MISLEADING: "MISLEADING",
  UNSAFE: "UNSAFE",
  DISCRIMINATION: "DISCRIMINATION",
  INAPPROPRIATE: "INAPPROPRIATE",
  OTHER: "OTHER",
} as const;
export type ReportReason = (typeof ReportReason)[keyof typeof ReportReason];

export type ReportListingRequest = {
  reason: ReportReason;
  /** Required when the reason is OTHER. */
  details?: string | null;
};

// ---------- Admin ----------

export const ReportStatus = {
  OPEN: "OPEN",
  RESOLVED: "RESOLVED",
  DISMISSED: "DISMISSED",
} as const;
export type ReportStatus = (typeof ReportStatus)[keyof typeof ReportStatus];

export type AdminActionType =
  | "SUSPEND_ROOM"
  | "RESTORE_ROOM"
  | "DISMISS_REPORTS"
  | "VERIFY_HOST"
  | "UNVERIFY_HOST"
  | "SUSPEND_HOST"
  | "RESTORE_HOST"
  | "VERIFY_PROVIDER"
  | "UNVERIFY_PROVIDER"
  | "CREATE_CATEGORY"
  | "UPDATE_CATEGORY"
  | "HIDE_CATEGORY"
  | "SHOW_CATEGORY"
  | "DELETE_CATEGORY"
  | "REORDER_CATEGORIES";

export type AdminSummaryDto = {
  openReports: number;
  roomsWithOpenReports: number;
  unverifiedHosts: number;
  takenDownRooms: number;
  suspendedHosts: number;
  /** Pros offering at least one service who aren't verified yet. */
  unverifiedProviders: number;
};

/** A room in the reports queue. */
export type ReportedRoomDto = {
  room: { id: string; title: string; area: string; photoUrl: string | null; isActive: boolean; takenDownAt: string | null };
  host: { id: string; name: string; isVerified: boolean; suspendedAt: string | null };
  openReports: number;
  totalReports: number;
  /** Open reports by reason. */
  reasons: Partial<Record<ReportReason, number>>;
  lastReportedAt: string;
};

export type ReportQueueFilter = "open" | "all";

export type AdminReportDto = {
  id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reporter: { id: string; name: string; email: string };
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
};

export type AdminActionDto = {
  id: string;
  type: AdminActionType;
  adminName: string;
  note: string | null;
  createdAt: string;
};

export type AdminHostDto = {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  about: string;
  isVerified: boolean;
  verifiedAt: string | null;
  suspendedAt: string | null;
  suspensionReason: string | null;
  /** When the account was created. */
  memberSince: string;
  /** When they became a host. */
  hostSince: string;
  listingsCount: number;
  endedStays: number;
  rating: number;
  reviewsCount: number;
  /** Open reports across all their rooms. */
  openReports: number;
};

export type AdminHostFilter = "unverified" | "verified" | "suspended" | "all";

export type AdminRoomDto = {
  room: HostListingDto & { takenDownAt: string | null };
  host: AdminHostDto;
  reports: AdminReportDto[];
  history: AdminActionDto[];
};

export type AdminHostDetailDto = {
  host: AdminHostDto;
  rooms: { id: string; title: string; area: string; isActive: boolean; takenDownAt: string | null; openReports: number }[];
  history: AdminActionDto[];
};

export type AdminProviderDto = {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  profession: string | null;
  bio: string | null;
  location: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  verifiedAt: string | null;
  /** When the account was created. */
  memberSince: string;
  servicesCount: number;
  activeServicesCount: number;
  completedJobs: number;
  rating: number;
  reviewsCount: number;
};

/** "unverified": not verified and offering at least one service, so there's something to check. */
export type AdminProviderFilter = "unverified" | "verified" | "all";

export type AdminProviderDetailDto = {
  provider: AdminProviderDto;
  services: { id: string; name: string; category: string; price: number; isActive: boolean }[];
  history: AdminActionDto[];
};

/** Taking down a room or suspending hosting: the reason is shown to the host. */
export type ModerationReasonRequest = { reason: string };
/** Restoring, dismissing, verifying: an optional note for the audit trail. */
export type ModerationNoteRequest = { note?: string | null };

// ---------- Admin: categories ----------

export type AdminCategoryDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconName: string | null;
  sortOrder: number;
  /** Hidden categories aren't listed and can't be chosen for new services. */
  isHidden: boolean;
  /** Every service in it, paused ones included. It can be deleted only when this is 0. */
  servicesCount: number;
  /** Services customers can book right now. */
  activeServicesCount: number;
};

export type AdminCategoriesDto = {
  /** All categories, hidden ones included, in their public order. */
  categories: AdminCategoryDto[];
  /** Recent category changes, newest first. Each note names the category, so it reads after a delete. */
  history: AdminActionDto[];
};

/** POST /admin/categories. Without a slug, one is made from the name. */
export type CreateCategoryRequest = {
  name: string;
  slug?: string;
  description?: string | null;
  iconName?: CategoryIcon | null;
};

/** PATCH /admin/categories/:id: only the fields given change. */
export type UpdateCategoryRequest = Partial<CreateCategoryRequest> & { isHidden?: boolean };

/** PUT /admin/categories/order: every category id, in the new order. */
export type ReorderCategoriesRequest = { ids: string[] };

// ---------- Messages ----------

/** Longest message, in characters. */
export const MESSAGE_MAX_LENGTH = 2000;

export type MessageDto = {
  id: string;
  body: string;
  /** Sent by the signed-in user. */
  mine: boolean;
  /** "Deleted user" once the sender deletes their account. */
  senderName: string;
  /** When the other person first saw it. */
  readAt: string | null;
  createdAt: string;
};

/**
 * The messages on one booking or stay, oldest first. Fetching it marks the other person's messages
 * read, but they come back as they were before: `readAt: null` on one of theirs means it was new.
 */
export type MessageThreadDto = {
  messages: MessageDto[];
  /** Whether the signed-in user can send a message now. */
  canSend: boolean;
  /** Why not, when they can't. */
  closedReason: string | null;
};

export type SendMessageRequest = { body: string };

/** Unread messages for the signed-in user, by booking and by stay. */
export type UnreadMessagesDto = {
  total: number;
  bookings: Record<string, number>;
  stays: Record<string, number>;
  /** Totals for where they're listed: bookings, stays as a renter (/stays), as a host (/hosting). */
  byArea: { bookings: number; stays: number; hosting: number };
};

// ---------- Notifications (the bell) ----------

/** What a notification is about, for its icon. */
export type NotificationKind = "BOOKING" | "REVIEW" | "STAY" | "REMINDER" | "ACCOUNT";

/** How long notifications are kept, in days. */
export const NOTIFICATION_KEEP_DAYS = 90;

export type NotificationDto = {
  id: string;
  kind: NotificationKind;
  /** e.g. "New booking request" */
  title: string;
  /** e.g. "Priya Raman · Deep Home Cleaning · Tue, Dec 16 at 2:30 PM" */
  body: string | null;
  /** Where it leads in the web app, e.g. "/bookings/<id>" */
  link: string;
  readAt: string | null;
  createdAt: string;
};

/** A page of someone's notifications, newest first, and how many they haven't read. */
export type NotificationListDto = Paginated<NotificationDto> & { unread: number };

export type UnreadNotificationsDto = { unread: number };

/** Marks these as read, or all of them. */
export type MarkNotificationsReadRequest = { ids: string[] } | { all: true };

// ---------- Email preferences ----------

/** Kinds of email people can turn off. Account, security, booking and stay updates always send. */
export const EMAIL_TOPICS = ["messages", "reminders", "reviews"] as const;
export type EmailTopic = (typeof EMAIL_TOPICS)[number];

export const EMAIL_TOPIC_INFO: Record<EmailTopic, { label: string; description: string }> = {
  messages: { label: "New messages", description: "When someone messages you about a booking or stay." },
  reminders: {
    label: "Reminders",
    description: "The day before a job or move-in, and one reminder to review a job or stay.",
  },
  reviews: {
    label: "Reviews and replies",
    description: "When a customer reviews your work, or a pro replies to your review.",
  },
};

export type EmailPreferencesDto = Record<EmailTopic, boolean>;
export type UpdateEmailPreferencesRequest = Partial<EmailPreferencesDto>;

/** What an unsubscribe link is about, for the page it opens. */
export type UnsubscribeLinkDto = {
  topic: EmailTopic;
  /** The address it was sent to, partly hidden, e.g. "t•••@example.com". */
  email: string;
  subscribed: boolean;
};

/** Undoing an unsubscribe sends `subscribed: true`; leaving it out unsubscribes. */
export type UnsubscribeRequest = { subscribed?: boolean };

// ---------------------------------------------------------------------------
// Saved pros and rooms
// ---------------------------------------------------------------------------

/** Most pros, and most rooms, one person can save. */
export const MAX_SAVED = 200;

/** What the signed-in person has saved, to fill in the hearts. */
export type SavedIdsDto = {
  providers: string[];
  rooms: string[];
};

/** The Saved page, newest first. Rooms that are hidden or taken down are left out until they're back. */
export type SavedDto = {
  providers: ProviderSummaryDto[];
  rooms: RoomListingDto[];
};

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

/**
 * The signed-in person's private calendar feed: their accepted jobs and stays, for Google or
 * Apple Calendar to subscribe to. `token` is null while the feed is off.
 */
export type CalendarFeedDto = {
  token: string | null;
};

/** "on" keeps the current link if there is one; "reset" makes a new one and stops the old. */
export type ChangeCalendarFeedRequest = {
  action: "on" | "reset" | "off";
};
