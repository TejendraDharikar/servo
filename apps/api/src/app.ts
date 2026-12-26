import type { Express } from "express";
import type { CheckDatabaseHealthUseCase } from "./application/use-cases/health/check-database-health.use-case.js";
import type { UserRepository } from "./application/ports/user-repository.port.js";
import type { PasswordHasher } from "./application/ports/password-hasher.port.js";
import type { TokenService } from "./application/ports/token-service.port.js";
import type { ProviderRepository } from "./application/ports/provider-repository.port.js";
import type { ServiceRepository } from "./application/ports/service-repository.port.js";
import type { CategoryRepository } from "./application/ports/category-repository.port.js";
import type { CatalogQueryService } from "./application/ports/catalog-query.port.js";
import type { BookingRepository } from "./application/ports/booking-repository.port.js";
import type { BookingQueryService } from "./application/ports/booking-query.port.js";
import type { ReviewRepository } from "./application/ports/review-repository.port.js";
import type {
  HostRepository,
  ListingRepository,
  RentalRepository,
  StayReviewRepository,
  ListingReportRepository,
} from "./application/ports/rental-repositories.port.js";
import type { RentalQueryService } from "./application/ports/rental-query.port.js";
import type { AvailabilityRepository, SchedulingSettings } from "./application/ports/availability.port.js";
import type { PhotoStorage } from "./application/ports/photo-storage.port.js";
import type { UploadedPhotoRepository } from "./application/ports/uploaded-photo-repository.port.js";
import {
  AddTimeOff,
  GetMyAvailability,
  GetServiceAvailability,
  RemoveTimeOff,
  SetWorkingHours,
} from "./application/use-cases/availability/availability.use-cases.js";
import { UploadPhoto } from "./application/use-cases/photos/upload-photo.use-case.js";
import { PhotoController } from "./presentation/controllers/photo.controller.js";
import { createUploadRoutes } from "./presentation/routes/photo.routes.js";
import type { AdminQueryService, ModerationRepository } from "./application/ports/admin.port.js";
import {
  GetAdminHost,
  GetAdminProvider,
  GetAdminRoom,
  GetAdminSummary,
  ListAdminProviders,
  ListHosts,
  ListReportedRooms,
  ModerateHost,
  ModerateProvider,
  ModerateRoom,
} from "./application/use-cases/admin/admin.use-cases.js";
import { AdminController } from "./presentation/controllers/admin.controller.js";
import { createAdminRoutes } from "./presentation/routes/admin.routes.js";
import {
  CategoryAdmin,
  CreateCategory,
  DeleteCategory,
  ListAdminCategories,
  ReorderCategories,
  UpdateCategory,
} from "./application/use-cases/admin/category.use-cases.js";
import { GetSystemHealth } from "./application/use-cases/health/get-system-health.use-case.js";
import { RegisterUser } from "./application/use-cases/auth/register-user.use-case.js";
import { LoginUser } from "./application/use-cases/auth/login-user.use-case.js";
import { GetCurrentUser } from "./application/use-cases/auth/get-current-user.use-case.js";
import { ListCategories } from "./application/use-cases/catalog/list-categories.use-case.js";
import { ListServices } from "./application/use-cases/catalog/list-services.use-case.js";
import { GetService } from "./application/use-cases/catalog/get-service.use-case.js";
import { ListProviders } from "./application/use-cases/catalog/list-providers.use-case.js";
import { GetProvider } from "./application/use-cases/catalog/get-provider.use-case.js";
import { GetMyProviderProfile } from "./application/use-cases/providers/get-my-provider-profile.use-case.js";
import { UpdateMyProviderProfile } from "./application/use-cases/providers/update-my-provider-profile.use-case.js";
import { CreateService } from "./application/use-cases/services/create-service.use-case.js";
import { UpdateService } from "./application/use-cases/services/update-service.use-case.js";
import { DeleteService } from "./application/use-cases/services/delete-service.use-case.js";
import { CreateBooking } from "./application/use-cases/bookings/create-booking.use-case.js";
import { ListMyBookings } from "./application/use-cases/bookings/list-my-bookings.use-case.js";
import { GetBooking } from "./application/use-cases/bookings/get-booking.use-case.js";
import { PerformBookingAction } from "./application/use-cases/bookings/perform-booking-action.use-case.js";
import { DisputeNoShow } from "./application/use-cases/bookings/dispute-no-show.use-case.js";
import {
  ChangeBookingTime,
  DecideTimeChange,
  GetBookingAvailability,
  type BookingTimeDependencies,
} from "./application/use-cases/bookings/change-booking-time.use-cases.js";
import { CreateReview } from "./application/use-cases/reviews/create-review.use-case.js";
import {
  DeleteReview,
  EditReview,
  RemoveReviewReply,
  ReplyToReview,
  ReviewChanges,
} from "./application/use-cases/reviews/change-review.use-cases.js";
import { ListProviderReviews } from "./application/use-cases/reviews/list-provider-reviews.use-case.js";
import { GetHighlights } from "./application/use-cases/catalog/get-highlights.use-case.js";
import { GetSitemap } from "./application/use-cases/catalog/get-sitemap.use-case.js";
import {
  CreateListing,
  DeleteListing,
  GetMyHostProfile,
  GetMyListing,
  ListMyListings,
  UpdateListing,
  UpsertMyHostProfile,
} from "./application/use-cases/rentals/hosting.use-cases.js";
import { GetListing, ListRoomReviews, ReportListing, SearchListings } from "./application/use-cases/rentals/rooms.use-cases.js";
import {
  GetRental,
  ListMyRentals,
  PerformRentalAction,
  RequestStay,
  ReviewStay,
} from "./application/use-cases/rentals/rentals.use-cases.js";
import { UserRole } from "./domain/enums/user-role.enum.js";
import { HealthController } from "./presentation/controllers/health.controller.js";
import { AuthController } from "./presentation/controllers/auth.controller.js";
import { CatalogController } from "./presentation/controllers/catalog.controller.js";
import { ProviderWorkspaceController } from "./presentation/controllers/provider-workspace.controller.js";
import { BookingController } from "./presentation/controllers/booking.controller.js";
import { RentalController } from "./presentation/controllers/rental.controller.js";
import { createBookingRoutes } from "./presentation/routes/booking.routes.js";
import { createHostingRoutes, createRentalRoutes, createRoomRoutes } from "./presentation/routes/rental.routes.js";
import { createHealthRoutes } from "./presentation/routes/health.routes.js";
import { createAuthRoutes } from "./presentation/routes/auth.routes.js";
import { createApiRouter } from "./presentation/routes/api.router.js";
import {
  createCategoryRoutes,
  createHighlightsRoutes,
  createSitemapRoutes,
  createProviderRoutes,
  createServiceRoutes,
} from "./presentation/routes/catalog.routes.js";
import { createOptionalAuth, createRequireAuth, requireRole } from "./presentation/middleware/auth.middleware.js";
import type { AccountRepository } from "./application/ports/account-repository.port.js";
import type { PasswordResetRepository } from "./application/ports/password-reset-repository.port.js";
import type { MessageRepository } from "./application/ports/message-repository.port.js";
import type { RecipientDirectory } from "./application/ports/recipient-directory.port.js";
import { GetMessages, GetUnreadMessages, SendMessage, Threads } from "./application/use-cases/messages/messages.use-cases.js";
import { MessageController } from "./presentation/controllers/message.controller.js";
import { EmailPreferenceController } from "./presentation/controllers/email-preference.controller.js";
import { createEmailPreferenceRoutes } from "./presentation/routes/email-preference.routes.js";
import {
  GetEmailPreferences,
  ReadUnsubscribeLink,
  Unsubscribe,
  UpdateEmailPreferences,
} from "./application/use-cases/account/email-preferences.use-cases.js";
import type { EmailPreferenceRepository, UnsubscribeLinks } from "./application/ports/email-preferences.port.js";
import type { SavedRepository } from "./application/ports/saved-repository.port.js";
import { GetSaved, GetSavedIds, Save, Unsave } from "./application/use-cases/saved/saved.use-cases.js";
import { SavedController } from "./presentation/controllers/saved.controller.js";
import { createSavedRoutes } from "./presentation/routes/saved.routes.js";
import type { NotificationRepository } from "./application/ports/notification-repository.port.js";
import {
  CountUnreadNotifications,
  ListNotifications,
  MarkNotificationsRead,
} from "./application/use-cases/notifications/notifications.use-cases.js";
import { NotificationController } from "./presentation/controllers/notification.controller.js";
import { createNotificationRoutes } from "./presentation/routes/notification.routes.js";
import type { BookingSeriesRepository } from "./application/ports/booking-series-repository.port.js";
import { RepeatBookings, StopRepeating } from "./application/use-cases/bookings/repeat-bookings.use-cases.js";
import type { CalendarFeedLinks, CalendarFeedRepository } from "./application/ports/calendar-feed.port.js";
import {
  ChangeCalendarFeed,
  GetBookingCalendar,
  GetCalendarFeed,
  GetCalendarFeedSettings,
  GetStayCalendar,
} from "./application/use-cases/calendar/calendar.use-cases.js";
import { CalendarController } from "./presentation/controllers/calendar.controller.js";
import { createCalendarRoutes } from "./presentation/routes/calendar.routes.js";
import { createMessageRoutes } from "./presentation/routes/message.routes.js";
import type { EmailVerificationRepository } from "./application/ports/email-verification-repository.port.js";
import {
  ConfirmEmail,
  EmailConfirmations,
  ResendEmailConfirmation,
} from "./application/use-cases/auth/email-verification.use-cases.js";
import { RequestPasswordReset, ResetPassword } from "./application/use-cases/auth/password-reset.use-cases.js";
import type { SessionStore } from "./application/ports/session-store.port.js";
import { noNotifications, type Notifications } from "./application/notifications/notifier.js";
import { ChangePassword, DeleteAccount, UpdateAccount } from "./application/use-cases/account/account.use-cases.js";
import { createExpressApp } from "./infrastructure/http/create-express-app.js";
import type { RateLimiters } from "./presentation/middleware/rate-limit.middleware.js";
import type { Logger } from "./infrastructure/observability/logger.js";
import { logErrorReporter, type ErrorReporter } from "./infrastructure/observability/error-reporter.js";

export interface AppDependencies {
  checkDatabaseHealth: CheckDatabaseHealthUseCase;
  userRepository: UserRepository;
  passwordHasher: PasswordHasher;
  tokenService: TokenService;
  providerRepository: ProviderRepository;
  serviceRepository: ServiceRepository;
  categoryRepository: CategoryRepository;
  catalogQueries: CatalogQueryService;
  bookingRepository: BookingRepository;
  bookingQueries: BookingQueryService;
  reviewRepository: ReviewRepository;
  hostRepository: HostRepository;
  listingRepository: ListingRepository;
  rentalRepository: RentalRepository;
  stayReviewRepository: StayReviewRepository;
  listingReportRepository: ListingReportRepository;
  rentalQueries: RentalQueryService;
  moderationRepository: ModerationRepository;
  adminQueries: AdminQueryService;
  accountRepository: AccountRepository;
  passwordResetRepository: PasswordResetRepository;
  emailVerificationRepository: EmailVerificationRepository;
  messageRepository: MessageRepository;
  /** Who to email; also tells whether the other side of a booking still has an account. */
  recipientDirectory: RecipientDirectory;
  sessionStore: SessionStore;
  availabilityRepository: AvailabilityRepository;
  /** Time zone of providers' working hours, and (for tests) a fixed clock. */
  scheduling: SchedulingSettings;
  photoStorage: PhotoStorage;
  uploadedPhotoRepository: UploadedPhotoRepository;
  emailPreferenceRepository: EmailPreferenceRepository;
  savedRepository: SavedRepository;
  /** What's in each person's bell; the in-app notifier writes it. */
  notificationRepository: NotificationRepository;
  /** Repeating jobs. */
  bookingSeriesRepository: BookingSeriesRepository;
  /** Signs the unsubscribe links in emails; the notifier must use the same one. */
  unsubscribeLinks: UnsubscribeLinks;
  calendarFeedRepository: CalendarFeedRepository;
  /** Signs the private calendar feed links. */
  calendarFeedLinks: CalendarFeedLinks;
  /** The web app's address, for links inside calendar events. */
  appUrl: string;
  /** Set when photos are stored on this machine, so the API serves them at /api/photos. */
  photoDirectory?: string;
  auth: {
    cookieName: string;
    cookieMaxAgeMs: number;
    secureCookies: boolean;
  };
  corsOrigin?: string;
  /** Hops of trusted reverse proxy in front of the API (Express "trust proxy"). */
  trustProxy?: number;
  rateLimiters: RateLimiters;
  logger: Logger;
  /** Defaults to writing unexpected errors to the log. */
  errorReporter?: ErrorReporter;
  /** Emails and bell notifications about bookings, stays and moderation. Defaults to none. */
  notifications?: Notifications;
}

export function createApp(deps: AppDependencies): Express {
  // Application use cases
  const getSystemHealth = new GetSystemHealth();
  const loginUser = new LoginUser(deps.userRepository, deps.passwordHasher, deps.tokenService);
  const getCurrentUser = new GetCurrentUser(deps.userRepository);
  const {
    providerRepository,
    serviceRepository,
    categoryRepository,
    catalogQueries,
    bookingRepository,
    bookingQueries,
    reviewRepository,
    hostRepository,
    listingRepository,
    rentalRepository,
    stayReviewRepository,
    listingReportRepository,
    rentalQueries,
    moderationRepository,
    adminQueries,
    availabilityRepository,
    scheduling,
  } = deps;
  const notifications = deps.notifications ?? noNotifications;
  const emailConfirmations = new EmailConfirmations(deps.emailVerificationRepository, notifications);
  const registerUser = new RegisterUser(deps.userRepository, deps.passwordHasher, deps.tokenService, emailConfirmations);

  const getBooking = new GetBooking(providerRepository, bookingQueries);
  const getRental = new GetRental(rentalQueries);

  // Presentation controllers & middleware
  const healthController = new HealthController({
    checkDatabaseHealth: deps.checkDatabaseHealth,
    getSystemHealth,
  });
  const authController = new AuthController({
    registerUser,
    loginUser,
    getCurrentUser,
    updateAccount: new UpdateAccount(deps.userRepository, deps.accountRepository),
    changePassword: new ChangePassword(deps.userRepository, deps.accountRepository, deps.passwordHasher, deps.tokenService),
    deleteAccount: new DeleteAccount(deps.userRepository, deps.accountRepository, deps.passwordHasher),
    requestPasswordReset: new RequestPasswordReset(deps.userRepository, deps.passwordResetRepository, notifications),
    resetPassword: new ResetPassword(deps.userRepository, deps.passwordResetRepository, deps.passwordHasher, deps.tokenService),
    confirmEmail: new ConfirmEmail(deps.userRepository, deps.emailVerificationRepository),
    resendEmailConfirmation: new ResendEmailConfirmation(deps.userRepository, emailConfirmations),
    ...deps.auth,
  });
  const requireAuth = createRequireAuth({
    tokenService: deps.tokenService,
    sessions: deps.sessionStore,
    cookieName: deps.auth.cookieName,
  });

  const catalogController = new CatalogController({
    listCategories: new ListCategories(catalogQueries),
    listServices: new ListServices(catalogQueries, availabilityRepository, scheduling),
    getService: new GetService(catalogQueries),
    listProviders: new ListProviders(catalogQueries, availabilityRepository, scheduling),
    getProvider: new GetProvider(catalogQueries),
    listProviderReviews: new ListProviderReviews(catalogQueries),
    getHighlights: new GetHighlights(catalogQueries),
    getSitemap: new GetSitemap(catalogQueries),
    getServiceAvailability: new GetServiceAvailability(serviceRepository, availabilityRepository, scheduling),
  });
  const workspaceController = new ProviderWorkspaceController({
    getMyProviderProfile: new GetMyProviderProfile(providerRepository, catalogQueries),
    updateMyProviderProfile: new UpdateMyProviderProfile(providerRepository, catalogQueries),
    createService: new CreateService(providerRepository, serviceRepository, categoryRepository, catalogQueries, deps.userRepository),
    updateService: new UpdateService(providerRepository, serviceRepository, categoryRepository, catalogQueries),
    deleteService: new DeleteService(providerRepository, serviceRepository),
    getMyAvailability: new GetMyAvailability(providerRepository, availabilityRepository, scheduling),
    setWorkingHours: new SetWorkingHours(providerRepository, availabilityRepository, scheduling),
    addTimeOff: new AddTimeOff(providerRepository, availabilityRepository, scheduling),
    removeTimeOff: new RemoveTimeOff(providerRepository, availabilityRepository, scheduling),
  });
  const reviewChanges = new ReviewChanges(
    providerRepository,
    bookingRepository,
    reviewRepository,
    bookingQueries,
    notifications,
  );
  const bookingTime: BookingTimeDependencies = {
    providers: providerRepository,
    services: serviceRepository,
    bookings: bookingRepository,
    bookingQueries,
    availability: availabilityRepository,
    scheduling,
    notifications,
  };
  const errorReporter = deps.errorReporter ?? logErrorReporter(deps.logger);
  const repeatDeps = {
    series: deps.bookingSeriesRepository,
    services: serviceRepository,
    providers: providerRepository,
    bookings: bookingRepository,
    bookingQueries,
    availability: availabilityRepository,
    scheduling,
    notifications,
  };
  const repeats = new RepeatBookings({
    ...repeatDeps,
    onError: (error) => errorReporter.report(error, { path: "Booking the next repeat" }),
  });
  const bookingController = new BookingController({
    createBooking: new CreateBooking(
      serviceRepository,
      providerRepository,
      bookingRepository,
      bookingQueries,
      availabilityRepository,
      scheduling,
      notifications,
    ),
    listMyBookings: new ListMyBookings(providerRepository, bookingQueries),
    getBooking,
    performBookingAction: new PerformBookingAction(
      providerRepository,
      bookingRepository,
      bookingQueries,
      notifications,
      scheduling.now,
      repeats,
    ),
    stopRepeating: new StopRepeating(repeatDeps, scheduling.now),
    disputeNoShow: new DisputeNoShow(providerRepository, bookingRepository, bookingQueries, notifications),
    getBookingAvailability: new GetBookingAvailability(bookingTime),
    changeBookingTime: new ChangeBookingTime(bookingTime),
    decideTimeChange: new DecideTimeChange(bookingTime),
    createReview: new CreateReview(providerRepository, bookingRepository, reviewRepository, bookingQueries, notifications),
    editReview: new EditReview(reviewChanges),
    deleteReview: new DeleteReview(reviewChanges),
    replyToReview: new ReplyToReview(reviewChanges),
    removeReviewReply: new RemoveReviewReply(reviewChanges),
  });
  const rentalController = new RentalController({
    getMyHostProfile: new GetMyHostProfile(rentalQueries),
    upsertMyHostProfile: new UpsertMyHostProfile(hostRepository, rentalQueries),
    listMyListings: new ListMyListings(hostRepository, rentalQueries),
    getMyListing: new GetMyListing(hostRepository, listingRepository, rentalQueries),
    createListing: new CreateListing(hostRepository, listingRepository, rentalQueries, deps.userRepository),
    updateListing: new UpdateListing(hostRepository, listingRepository, rentalQueries),
    deleteListing: new DeleteListing(hostRepository, listingRepository),
    searchListings: new SearchListings(rentalQueries),
    getListing: new GetListing(hostRepository, rentalQueries, listingReportRepository),
    requestStay: new RequestStay(listingRepository, rentalRepository, rentalQueries, notifications),
    listMyRentals: new ListMyRentals(hostRepository, rentalQueries),
    getRental,
    performRentalAction: new PerformRentalAction(rentalRepository, listingRepository, rentalQueries, notifications),
    reviewStay: new ReviewStay(rentalRepository, stayReviewRepository, rentalQueries),
    listRoomReviews: new ListRoomReviews(rentalQueries),
    reportListing: new ReportListing(listingRepository, listingReportRepository),
  });
  const categoryAdmin = new CategoryAdmin(categoryRepository, adminQueries);
  const adminController = new AdminController({
    getSummary: new GetAdminSummary(adminQueries),
    listReportedRooms: new ListReportedRooms(adminQueries),
    getRoom: new GetAdminRoom(adminQueries),
    moderateRoom: new ModerateRoom(moderationRepository, adminQueries, notifications),
    listHosts: new ListHosts(adminQueries),
    getHost: new GetAdminHost(adminQueries),
    moderateHost: new ModerateHost(moderationRepository, adminQueries, notifications),
    listProviders: new ListAdminProviders(adminQueries),
    getProvider: new GetAdminProvider(adminQueries),
    moderateProvider: new ModerateProvider(moderationRepository, adminQueries),
    listCategories: new ListAdminCategories(categoryAdmin),
    createCategory: new CreateCategory(categoryAdmin),
    updateCategory: new UpdateCategory(categoryAdmin),
    deleteCategory: new DeleteCategory(categoryAdmin),
    reorderCategories: new ReorderCategories(categoryAdmin),
  });
  const rentalRouteDeps = {
    controller: rentalController,
    requireAuth,
    optionalAuth: createOptionalAuth({
      tokenService: deps.tokenService,
      sessions: deps.sessionStore,
      cookieName: deps.auth.cookieName,
    }),
  };
  const catalogRouteDeps = {
    catalog: catalogController,
    workspace: workspaceController,
    providerOnly: [requireAuth, requireRole(UserRole.PROVIDER)],
  };

  const threads = new Threads(bookingQueries, providerRepository, rentalQueries, deps.recipientDirectory);

  // Presentation routes
  const apiRouter = createApiRouter({
    healthRoutes: createHealthRoutes(healthController),
    authRoutes: createAuthRoutes(authController, requireAuth, deps.rateLimiters),
    categoryRoutes: createCategoryRoutes(catalogRouteDeps),
    highlightsRoutes: createHighlightsRoutes(catalogRouteDeps),
    sitemapRoutes: createSitemapRoutes(catalogRouteDeps),
    serviceRoutes: createServiceRoutes(catalogRouteDeps),
    providerRoutes: createProviderRoutes(catalogRouteDeps),
    bookingRoutes: createBookingRoutes({
      controller: bookingController,
      requireAuth,
      customerOnly: requireRole(UserRole.CUSTOMER),
    }),
    hostingRoutes: createHostingRoutes(rentalRouteDeps),
    roomRoutes: createRoomRoutes(rentalRouteDeps),
    rentalRoutes: createRentalRoutes(rentalRouteDeps),
    adminRoutes: createAdminRoutes({ controller: adminController, adminOnly: [requireAuth, requireRole(UserRole.ADMIN)] }),
    messageRoutes: createMessageRoutes({
      controller: new MessageController({
        getMessages: new GetMessages(threads, deps.messageRepository),
        sendMessage: new SendMessage(threads, deps.messageRepository, notifications),
        getUnreadMessages: new GetUnreadMessages(deps.messageRepository),
      }),
      requireAuth,
      sendLimit: deps.rateLimiters.messages,
    }),
    emailPreferenceRoutes: createEmailPreferenceRoutes({
      controller: new EmailPreferenceController({
        getEmailPreferences: new GetEmailPreferences(deps.emailPreferenceRepository),
        updateEmailPreferences: new UpdateEmailPreferences(deps.emailPreferenceRepository),
        readUnsubscribeLink: new ReadUnsubscribeLink(deps.unsubscribeLinks, deps.emailPreferenceRepository),
        unsubscribe: new Unsubscribe(deps.unsubscribeLinks, deps.emailPreferenceRepository),
      }),
      requireAuth,
    }),
    savedRoutes: createSavedRoutes({
      controller: new SavedController({
        getSaved: new GetSaved(deps.savedRepository),
        getSavedIds: new GetSavedIds(deps.savedRepository),
        save: new Save(deps.savedRepository),
        unsave: new Unsave(deps.savedRepository),
      }),
      requireAuth,
    }),
    notificationRoutes: createNotificationRoutes({
      controller: new NotificationController({
        listNotifications: new ListNotifications(deps.notificationRepository),
        countUnreadNotifications: new CountUnreadNotifications(deps.notificationRepository),
        markNotificationsRead: new MarkNotificationsRead(deps.notificationRepository, scheduling.now),
      }),
      requireAuth,
    }),
    calendarRoutes: createCalendarRoutes({
      controller: new CalendarController({
        getBookingCalendar: new GetBookingCalendar(
          getBooking,
          async (providerId) => (await providerRepository.findById(providerId))?.userId ?? null,
          { appUrl: deps.appUrl, now: scheduling.now },
        ),
        getStayCalendar: new GetStayCalendar(getRental, { appUrl: deps.appUrl, now: scheduling.now }),
        getCalendarFeedSettings: new GetCalendarFeedSettings(deps.calendarFeedRepository, deps.calendarFeedLinks),
        changeCalendarFeed: new ChangeCalendarFeed(deps.calendarFeedRepository, deps.calendarFeedLinks),
        getCalendarFeed: new GetCalendarFeed(deps.calendarFeedRepository, deps.calendarFeedLinks, {
          appUrl: deps.appUrl,
          now: scheduling.now,
        }),
      }),
      requireAuth,
    }),
    uploadRoutes: createUploadRoutes({
      controller: new PhotoController({ uploadPhoto: new UploadPhoto(deps.photoStorage, deps.uploadedPhotoRepository) }),
      requireAuth,
      uploadRateLimit: deps.rateLimiters.upload,
    }),
  });

  // Infrastructure Express application
  return createExpressApp({
    apiRouter,
    corsOrigin: deps.corsOrigin,
    trustProxy: deps.trustProxy,
    apiRateLimit: deps.rateLimiters.api,
    photoDirectory: deps.photoDirectory,
    logger: deps.logger,
    errorReporter,
  });
}

export default createApp;
