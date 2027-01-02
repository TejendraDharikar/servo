# Servo roadmap

Servo is a marketplace where customers find local service providers (cleaning, plumbing,
electrical, …) and book them, and rent rooms from local hosts. See `README.md` for the
why. This roadmap lists what is built, what is next, and in what order. Each phase should
leave the app working end to end before the next one starts.

Status: ✅ done · 🚧 in progress · ⬜ not started

---

## Phase 0 — Foundations ✅

- ✅ Monorepo: `apps/api` (Express 5, clean architecture), `apps/web` (Next.js 16),
  `packages/database` (Prisma 7 + Postgres), `packages/contracts` (shared API types)
- ✅ Health endpoints (`/api/health`, `/api/health/db`)
- ✅ Auth: register / login / logout / me, bcrypt + JWT in an httpOnly cookie,
  `requireAuth` and `requireRole` middleware
- ✅ Web: login and register forms, session-aware navbar
- ✅ Catalog API: categories, services and providers (search, filters, sorting, pagination),
  provider profile and service management for providers
- ✅ Seed script with demo data (`npm run db:seed`)

## Phase 1 — Real data in the web app ✅

Replace mock data with the API so everything a visitor sees is real.

- ✅ Services page: search, category, area, price, rating, sorting, "Load more"
- ✅ Providers page: same, plus a "verified only" filter
- ✅ Provider profile page: real services, reviews and stats (invented stats removed)
- ✅ Home page: categories, featured services and top providers from the API
- ✅ Loading, empty and error states everywhere data is fetched; app-level error page
- ✅ Removed the unused mock catalog data

**Done when:** no page imports from `src/data` except testimonials, and the app works with
the API stopped (shows errors instead of crashing).

## Phase 2 — Provider dashboard ✅

Let providers run their own listing without touching the database.

- ✅ Protected `/dashboard` area (redirect to login when signed out; providers only)
- ✅ Overview: directory visibility, stats, profile checklist
- ✅ Edit profile: profession, bio, location, avatar URL
- ✅ Manage services: create, edit, activate/deactivate, delete
- ✅ Navbar link to the dashboard for providers; new providers land on the dashboard
- ✅ A provider's public profile refreshes as soon as they save a change (cache tag cleared by
  a server action). The services and providers lists and the home page still catch up
  within 60 s.

**Done when:** a new provider can sign up and publish a service that appears on `/services`.

## Phase 3 — Bookings ✅

The core transaction.

- ✅ API: customer creates a booking (service, date/time, address, details); the price is
  captured at booking time
- ✅ API: provider accepts / rejects / starts / completes; either side cancels while pending
  or accepted. One transition table in the `Booking` entity drives both the checks and the
  actions offered in the UI; simultaneous actions can't both succeed
- ✅ API: "my bookings" for customers and for providers (upcoming / past, paginated)
- ✅ `Provider.completedJobs` goes up when a booking completes
- ✅ Web: booking form from any service, "My bookings" and booking detail pages, provider
  dashboard tab with new-request count
- ✅ No double booking: accepting locks the provider and refuses a job that overlaps one
  they've already accepted (see Phase 8)
- ✅ Email notifications (see Phase 7)

**Done when:** a customer can book a seeded service and the provider can complete it.

## Phase 4 — Reviews ✅

- ✅ API: the customer reviews a completed booking (`POST /api/bookings/:id/review`, 1–5 stars
  and an optional comment); one review per booking, a double submit gets 409
- ✅ `rating` / `reviewsCount` on `Provider` and `Service` are recomputed from the review rows
  in the same transaction (the provider row is locked, so simultaneous reviews can't miscount)
- ✅ API: paginated public reviews (`GET /api/providers/:id/reviews`); bookings carry their
  review and a `canReview` flag
- ✅ Web: "Leave a review" on past bookings, star-rating form on the booking page, the review
  shown to both sides, reviews with the service name and "Show more" on provider profiles;
  the profile updates immediately after a review
- ✅ Seed: demo customers with completed bookings and 16 real reviews; ratings, review counts
  and completed jobs are computed from rows (no display-only numbers left)
- ✅ Reviews can be edited and deleted, and providers can reply (done in Phase 10)

**Done when:** a customer can review a finished job and see it on the provider's profile.

## Phase 5 — Quality and hardening ✅

- ✅ Automated tests (`apps/api/test`): 36 unit tests for the booking and review rules and
  the auth, booking and review use cases (in-memory fakes); 21 integration tests that drive
  the real app against a throwaway Postgres, including races (double submits, simultaneous
  actions and reviews), rate limits and HTTP hardening. See `apps/api/test/README.md`
- ✅ Rate limits per client IP: 10 failed sign-ins per 15 min, 30 sign-ups per hour,
  300 requests per minute. `TRUST_PROXY` makes the IP come from the proxy (Caddy) without
  letting clients fake it. Counters are in memory, so one API instance only for now
- ✅ Security headers: helmet on the API; nosniff, frame denial, referrer and permissions
  policies and HSTS on the web app. JSON bodies capped at 32 KB; malformed JSON is a 400
- ✅ Content Security Policy for the web app (done in Phase 9)
- ✅ Stop committing build output (`dist/` is ignored)
- ✅ Containers: API and web images, docker compose stack with Postgres, migrations and a
  proxy (see `deploy/README.md`)
- ✅ Browser smoke test for the main flows (`node e2e/smoke.mjs`)
- ✅ Upgrade Next.js to 16.4.6 (fixes the critical 16.4.0 advisories, including RCE in
  the image optimizer)
- ✅ `npm audit` is clean: lockfile regenerated, Prisma 7.10.1, zod 4 in the web app, and
  an override for `effect` (pinned by Prisma's config package)
- ✅ CI (`.github/workflows/ci.yml`), on every push and pull request: lint and typecheck,
  generated Prisma client in sync, unit tests, integration tests against a Postgres service,
  builds, `npm audit`; then the browser smoke test against the Docker stack
- ✅ Request logging: one JSON line per request (pino) with a request id, also sent back as
  `X-Request-Id`; cookies and auth headers are redacted; health checks aren't logged.
  Readable single-line logs in development. `LOG_LEVEL` sets the detail
- ✅ Unexpected errors go through one `ErrorReporter` (logs them with the request id; the 500
  response quotes the id); crashes are logged before the process exits
- ✅ Send unexpected errors to a hosted tracker (Sentry, done in Phase 9)

## Phase 6 — Room rentals ✅

A second side of the marketplace: people with a spare room list it, and people who need a
place to stay (students, workers who moved city, people between homes) find and rent it.

Decided: **any account can host** (a host profile added to the account, not a new role), so
one person keeps one history across services and rooms. **Both monthly and nightly** stays.

- ✅ Hosting: any signed-in user becomes a host with a short "about" and a phone number
  (`PUT /api/hosting/profile`); listings with title, description, public area, private
  address, room type, monthly or nightly price, deposit, available-from date, minimum stay,
  furnished, house rules and a photo link; edit, hide, and delete while it has no requests
- ✅ Search (`GET /api/rooms`): area, stay type, room type, price range, move-in date,
  furnished, sorting; room page with the host's profile and verified badge
- ✅ Stay requests (`/api/rentals`): the renter asks for dates with a message; one status table
  drives checks and buttons (pending → accepted → active → ended; declined; cancelled by
  either side before the stay starts). Monthly stays run in whole months; minimum and
  maximum stays are enforced; the price is captured at request time
- ✅ Privacy: the exact address and both phone numbers are shared only once the host accepts
- ✅ No double letting: accepting locks the room and refuses dates that overlap a stay that's
  already accepted; requests for those nights are refused too
- ✅ Web: rooms search and room page, "My stays", a hosting page (become a host, requests,
  rooms), listing forms; navbar links. Seeded demo hosts, rooms and stays
- ✅ Tests: unit tests for the stay rules and dates; integration tests for privacy, overlap
  races, ownership and dates; the browser smoke test covers hosting, requesting and accepting
- ✅ Reviews both ways after a stay ends (`POST /api/rentals/:id/review`): the renter reviews
  the room and host, the host reviews the renter, within 14 days of the host ending the stay.
  Reviews are blind: each stays hidden from the other side until both have reviewed or the
  window closes, so neither can answer a bad review with a revenge one
- ✅ Room and host ratings from published renter reviews (`GET /api/rooms/:id/reviews`, shown
  on room pages and cards); hosts see what other hosts said about a renter, and how many
  stays they've finished, when looking at a request
- ✅ Report a room (`POST /api/rooms/:id/report`): signed-in users pick a reason (scam,
  misleading, unsafe, discrimination, inappropriate, other with details), once per room.
  The host is never told who reported it. A room with open reports from 3 people is also
  logged as a warning, for alerting
- ✅ Admin area (`/api/admin`, `/admin`, admin accounts only). Admins are made with
  `npm run admin:create` (no sign-up, no seeded admin). Reports never hide a room on their own,
  so a few bad-faith reports can't take one down; an admin decides:
  - reports queue ranked by open reports, with each report's reason, details and reporter
  - take a room down with a reason the host sees: it leaves search and its page, open reports
    are resolved and pending requests cancelled; restore it later; or dismiss the reports
  - hosts list (to verify, verified, suspended, search): verify or unverify; suspend hosting,
    which hides all their rooms and stops them listing rooms or accepting stays, until restored
  - pros list (to verify, verified, all, search): "to verify" holds pros with at least one
    service up, waiting longest first; a pro's page shows their services, jobs done and rating,
    with verify or unverify and a note; the badge shows on their public profile and services
  - accepted and current stays are never cancelled automatically: the people in them are
    contacted instead
  - every decision is stored with who made it and why, and shown as a history; admins can't
    moderate their own rooms
  - tests: unit tests for the decisions, integration tests for access, visibility and
    side effects, and admin steps in the smoke test (CI creates a throwaway admin)
- ✅ Deposits and agreements (payments and contracts stay outside Servo):
  - guide page `/rooms/guide`: before paying, deposits, written agreements, moving in and out,
    and a section for hosts; linked from room pages, stays, the listing form and the footer
  - stays keep the deposit and house rules from request time, as they already did the price
  - printable agreement summary per accepted stay (`/stays/:id/agreement`): names, phones,
    address, dates, rent, deposit, house rules, blanks for the rest, and signature lines
  - deposit-and-agreement steps on the stay page for each status and side; room pages show
    the deposit in months' rent or nights
  - tests: integration test for the captured terms; smoke steps for the guide and summary

**Done when:** a host can list a room and a renter can find it, request it, and get an answer. ✅

## Phase 7 — Look and feel ✅

- ✅ Real fonts, self-hosted with `next/font`: Fraunces for headings, Figtree for text. Before
  this, a broken `--font-sans` variable meant every page fell back to the browser's serif
- ✅ Larger type scale (`text-xs` to `text-xl` each a step up; the smallest labels from
  10–11px to 12px), warmer background and darker secondary text
- ✅ Motion: pages ease in, card grids rise in one after another, home sections fade up as
  they scroll into view, cards lift and their photos zoom on hover, nav links underline,
  buttons press; all off when the visitor prefers reduced motion
- ✅ No made-up numbers on the home page: `GET /api/highlights` returns the real count of
  providers, rooms, completed jobs, the average rating, and the newest 4★+ reviews with a
  comment, which replace the hard-coded stats and testimonials (unused mock data removed)
- ✅ New home hero that shows both halves of Servo: a rotating "Find a trusted ___ near
  you" headline, one search box with "Book a service" and "Rent a room" tabs, counters for the
  real numbers, and an animated collage of a service, a room, the request steps and the
  verified badge
- ✅ `/rooms?stayType=MONTHLY|NIGHTLY` opens the rooms page on that stay type
- ✅ Servo logo (an S under a roof), used in the navbar, footer, agreement summary and as the
  site icon
- ✅ Only claims the app backs up: no background checks, licences, guarantees or support hours
  it doesn't have; the trust section now covers verified hosts, prices kept on the booking,
  reviews only from real bookings and room reports; dead footer links removed
- ✅ Privacy policy (`/privacy`) and terms of service (`/terms`) in plain language, matching
  what the app actually collects, shows and does; linked from the footer and sign-up.
  `CONTACT_EMAIL` sets the address they give for data and account requests
- ✅ Account settings (`/account`): change name and phone (hosts must keep one), change
  password (signs out every other device), delete account. Deleting cancels pending requests,
  takes services and rooms off Servo, wipes personal details and keeps finished bookings, stays
  and reviews for the other person as "Deleted user"; it waits while a booking or stay is
  accepted or under way, and admins can't delete themselves
- ✅ Sessions are checked against the account on every request: a password change or deletion
  ends old sessions at once, and role changes apply straight away
- ✅ Hosted setup documented in `deploy/hosted.md` (Vercel web, Render API on
  `api.servo.` subdomain, Neon), with a Deploy workflow: after CI passes on `main` it migrates
  Neon, deploys the API through a Render deploy hook, then the web app through a Vercel hook
- ✅ Email notifications through Resend: the pro or host hears about new requests; the
  customer or renter hears when it's accepted, declined or finished (with a link to review);
  cancellations go to the other side; hosts hear when a room is taken down or hosting is
  suspended, with the reason. Sent in the background, so a failed email never fails the
  request; deleted accounts get nothing. Without `RESEND_API_KEY` emails are written to the
  log. Sending sits behind an `EmailSender` port, so another provider is one new class

## Phase 8 — Scheduling and photos ✅

- ✅ Services have a length (30 minutes to 10 hours, in quarter hours) instead of a free-text
  estimate; a booking keeps the length it was made with. The migration turns old estimates
  ("2 - 3 hours", "1 day") into minutes, and keeps the old column until a later release
- ✅ Working hours per weekday (`/dashboard/availability`), in `APP_TIME_ZONE`. Until a pro
  saves their own, they take jobs 8:00 to 20:00 every day. Time off by the day, with a note
  only they see; refused while an accepted job falls on those days
- ✅ Customers pick a date and then one of the start times offered (every 30 minutes, at least
  an hour ahead) where the whole job fits the pro's hours and misses their time off and their
  accepted jobs. The API checks the same rules when the request arrives
- ✅ Requests don't hold time (the pro chooses among them), but accepting does: it locks the
  provider row and refuses a job that overlaps one already accepted or under way, so two
  overlapping jobs can't both be accepted, even at the same moment
- ✅ Photo uploads for profile, service and room photos, instead of pasted links. The browser
  shrinks them to 1600 px and re-encodes them (which drops location data); the API takes only
  JPEG, PNG and WebP up to 5 MB, judged by the bytes, and stores them in Cloudinary (signed
  uploads, `CLOUDINARY_URL`), an S3-compatible bucket (Cloudflare R2), or without either on
  its own disk at `/api/photos`

## Phase 9 — Error tracking and CSP ✅

- ✅ Sentry for the API, the Next.js server and browsers, on when a DSN is set (`SENTRY_DSN`,
  `NEXT_PUBLIC_SENTRY_DSN`). Errors only: no tracing, replay or session counts. The SDK is
  loaded on demand in the browser, so the site ships none of it while it's off
- ✅ Nothing personal is sent: `dataCollection` turns off user info, cookies, bodies, query
  strings and local variables (checked against a stand-in Sentry in the tests), with
  `ExhaustiveDataCollection` so an SDK update can't add a new kind of data unnoticed
- ✅ API crashes are reported and flushed before the process exits; error boundaries report
  what they catch; optional source-map upload with `SENTRY_AUTH_TOKEN`
- ✅ Content-Security-Policy on every page: own scripts only, no plugins or framing, forms and
  requests only to Servo, the API and Sentry; violations are reported to Sentry. The smoke test
  fails on any violation
- ⬜ Scripts still allow inline code: Next.js writes page data into inline scripts, and a
  nonce would make every page dynamic (no static pages or caching). Revisit if Next.js gets
  hash support for its inline scripts

## Phase 10 — Review edits and replies ✅

- ✅ The customer edits their review (`PATCH /api/bookings/:id/review`) or deletes it
  (`DELETE`), then may write a new one. Edits are marked "edited"; an unchanged save isn't
- ✅ The provider replies publicly (`PUT /api/bookings/:id/review/reply`), changes the reply or
  removes it (`DELETE`). Replies show under the review on the booking and the public profile
- ✅ Ratings and review counts are recomputed after every edit and delete, under the same
  provider lock as new reviews. An edit and a reply save different columns, so one made at
  the same moment as the other can't undo it
- ✅ Emails: the provider hears about each new review, the customer about the first reply
- ✅ Bookings say what the viewer may do (`canEditReview`, `canReplyToReview`); each side gets
  403 for the other's actions, and other users get 404
- ✅ Seed: three demo reviews have replies
- Stay reviews stay as they are: they're blind until both sides have written one, and editing
  after reading the other side's review would undo that

## Phase 11 — Admin: categories ✅

- ✅ `/admin/categories`: add a category (the link name is made from its name unless given),
  edit its name, link name, description and icon, move it up or down, hide or show it, and
  delete it when no service uses it, paused ones included
- ✅ Hidden categories leave the public list and take no new services. Services already in
  one keep working, and their pro can still edit them without moving them
- ✅ Renaming keeps the link name, so links don't break; changing the link name is separate
- ✅ Icons come from a fixed list shared by the API and the web app (`CATEGORY_ICONS`); the
  web build fails if one has no picture
- ✅ Every change goes in the admin audit trail (shown under "Recent changes"), readable even
  after a delete. Deleting and reordering lock the rows, so a service added or a category
  created at the same moment can't slip through
- ✅ The home page's cached category list is refreshed as soon as an admin changes one

## Phase 12 — Breaks in working hours ✅

- ✅ A day can have up to 4 working stretches, e.g. 8:00–13:00 and 14:00–20:00 for a lunch
  break. "Add a break" on `/dashboard/availability` splits the day's last stretch around an
  hour in its middle; each stretch can be changed or removed
- ✅ A job only fits inside one stretch, so it never runs across a break; times on offer
  restart at the start of each stretch
- ✅ Stretches that overlap are refused with a clear message; ones that touch are joined
- ✅ `WorkingHours` is unique per pro, weekday and start time (migration
  `20261218210000_working_hour_breaks`); existing hours carry over unchanged

## Phase 13 — Forgot password ✅

- ✅ "Forgot password?" on the sign-in page (`/forgot-password`) emails a link to
  `/reset-password`. It works once, for an hour; only a SHA-256 hash of its code is stored
- ✅ The answer is the same whether or not an account uses the email, and the email goes out
  in the background, so the form can't be used to find out who has an account
- ✅ At most 3 links an account an hour, and 10 requests a network an hour
- ✅ Setting the new password stops the account's other links, signs out every device and
  signs in this one. Deleted accounts get no email, and their links stop working

## Phase 14 — Email verification ✅

- ✅ Sign-up emails a "confirm your email" link (`/confirm-email`); opening it confirms, on any
  device, signed in or not. Links work for 3 days; only a hash of their code is stored
- ✅ Pros can't publish services, and hosts can't list rooms, until they confirm; customers can
  book straight away. Accounts from before this rule count as confirmed (the migration
  `20261219120000_email_verification` backfills them), as do seeded and CLI-made accounts
- ✅ A bar under the navigation reminds signed-in people who haven't confirmed, with "Send it
  again" (3 links an hour)
- ✅ Without a Resend key the API can send through any SMTP server (`SMTP_URL`). The Docker stack
  includes Mailpit, a local inbox, and the smoke test reads the sign-up and password links
  from it

## Phase 15 — Search engines ✅

- ✅ `sitemap.xml`: the main pages, each category with services, every listed pro and every
  public room (from a new `GET /api/sitemap`), refreshed hourly
- ✅ `robots.txt` keeps crawlers out of private pages and the API and points to the sitemap;
  Vercel preview deployments disallow everything
- ✅ Every page has a title ("… | Servo") and the public ones a description and a canonical
  link. Category pages (`/services?category=…`) get their own title; other filters point
  back to the category. Signed-in pages and emailed-link pages are marked noindex
- ✅ Link previews: a branded default picture (`/opengraph-image`), a pro's photo on their
  profile and a room's photo on its page
- ✅ The public address comes from `NEXT_PUBLIC_SITE_URL` (compose sets it from `PUBLIC_URL`;
  on Vercel the production domain is the fallback)

## Phase 16 — Messages on a booking ✅

- ✅ A thread on each booking (customer and pro) and each stay (renter and host), only for
  the two of them: `GET`/`POST /api/bookings/:id/messages` and `/api/rentals/:id/messages`
- ✅ Open while the booking or stay is live and for 14 days after it's completed or ends;
  closed once it's declined or cancelled, or if the other person deletes their account. The
  history stays readable, and a deleted sender shows as "Deleted user"
- ✅ An email when a message arrives, once per burst: no more until the recipient reads the
  thread. Up to 2,000 characters a message; at most 120 messages an hour per network
- ✅ Unread counts (`GET /api/messages/unread`): a red count on My bookings / Dashboard,
  Stays and Hosting in the nav, and "N new messages" on each booking and stay in the lists.
  Opening the thread marks it read, and the sender sees "Seen"
- ✅ The thread checks for new messages every 10 seconds while the page is open
- ✅ Smoke test: messages on a booking and a stay, end to end. The smoke stack runs with
  `RATE_LIMIT=false`, since it plays many people from one IP

## Phase 17 — Housekeeping ✅

- ✅ Uploads are recorded (`UploadedPhoto`). Once an hour the API deletes photos nobody has
  used for a day from storage (Cloudinary, the bucket or the local folder): never saved,
  replaced, or left by a deleted service, room or account. Photos uploaded earlier are
  tracked the first time they're seen in use; pictures from other sites are never touched
- ✅ `Service.durationEstimate` is off the schema, so no API reads it. The column itself goes
  in the next migration, so the API still running during this deploy doesn't break

## Phase 19 — Reminders ✅

- ✅ The day before an accepted job, the customer and the pro each get a reminder with the time
  and address (only for jobs booked at least a day ahead)
- ✅ The day before move-in, from 9:00 in the app's time zone, the renter and the host each get
  a reminder
- ✅ One review reminder, 3 days after a job is completed or a stay ends, to whoever hasn't
  reviewed it yet (stays say when reviews close). Only for jobs and stays finished in the last
  week, so turning this on doesn't email about old ones
- ✅ Runs hourly in the API next to the photo sweep; each reminder is claimed and marked sent in
  one statement, so it goes out once even with several API instances
- ✅ The old `Service.durationEstimate` column is dropped (migration `20261219230000_reminders`)

## Phase 20 — Email preferences ✅

- ✅ Three kinds of email can be turned off: new messages, reminders, and reviews and replies.
  The account page has a switch for each (`/account#emails`); emails about the account,
  password, bookings and stays always send
- ✅ Each of those emails says why it was sent and ends with "Unsubscribe" and "Email settings"
  links. The unsubscribe link works without signing in, asks before unsubscribing (so mail
  scanners that open links can't), and can be undone
- ✅ One-click unsubscribe for mail apps (`List-Unsubscribe` and `List-Unsubscribe-Post`
  headers, RFC 8058): their button posts to `/unsubscribe/one-click`
- ✅ Links are signed per account and kind of email (HMAC from `JWT_SECRET`), so a link can't be
  changed to unsubscribe someone else. Changing `JWT_SECRET` stops old links working; the
  account page still does
- ✅ Migration `20261220090000_email_preferences`: three columns on `User`, on by default
- ✅ Smoke test: the unsubscribe link, undo, the one-click post and the account switches

## Phase 18 — Room photo gallery ✅

- ✅ Rooms have up to 8 photos (`RoomListing.photos`, in order); the first is the cover, which
  cards, lists and stays keep showing as `photoUrl`
- ✅ The listing form takes several photos at once, and has buttons to move each one, make it
  the cover or remove it
- ✅ The room page has a gallery: swipe on touch screens (CSS scroll snapping), arrows and a
  "2 / 5" counter on larger screens, and thumbnails. Link previews carry every photo, and
  admins see them all when checking a reported room
- ✅ The photo sweep counts every photo of a room as in use
- ✅ Migration `20261220120000_room_photos` copies each room's photo in as its cover. The old
  `photoUrl` column stays until the next migration, so the API still running during the
  deploy doesn't break. Older clients that send one `photoUrl` replace just the cover
- ✅ Smoke test: three photos uploaded at once, a new cover, one removed, and the gallery

## Phase 21 — Saved pros and rooms ✅

- ✅ A heart on pro and room cards, and a Save / Saved button on their pages. It changes at once
  and changes back if saving fails; signed out, it leads to sign-in and back
- ✅ A private Saved page (`/saved`, heart in the nav), newest first. A room its host hides or an
  admin takes down is left off until it's back; it stays saved meanwhile
- ✅ `/api/saved`: `GET /`, `GET /ids`, and `PUT` / `DELETE` on `/providers/:id` and
  `/rooms/:id`, all safe to repeat. Up to 200 pros and 200 rooms each
- ✅ Deleting an account forgets its saves, and other people's saves of its pro profile and rooms
- ✅ Migration `20261220150000_saved`: `SavedProvider` and `SavedRoom`. The old
  `RoomListing.photoUrl` column still isn't dropped, in case this deploys right after room photos
- ✅ Smoke test: the signed-out heart, saving a room and a pro, the Saved page and unsaving

## Phase 22 — Working hours per service ✅

- ✅ A service can be offered "whenever I'm working" (the default) or only on some days or at
  some times, set on its form with the same editor as working hours (breaks included)
- ✅ A service's own hours only narrow the pro's: start times and bookings must fit both, and
  time off still applies. They must include at least one stretch long enough for one job
- ✅ Customers see "Offered only Tue: 10:00–14:00" when booking; the pro's services list shows
  it too
- ✅ Migration `20261220180000_service_hours`: `ServiceHours`, one row per stretch. The old
  `RoomListing.photoUrl` column is still left for a later migration
- ✅ Smoke test: Tuesdays only, other days closed, shown to customers, then reset

## Phase 23 — Calendar links ✅

- ✅ "Add to calendar" on accepted and started bookings and stays downloads a calendar file
  (`/api/calendar/bookings/:id.ics`, `/api/calendar/stays/:id.ics`), for either side; a job
  lasts as long as the service takes, a stay covers move-in through move-out day
- ✅ The "accepted" emails to the customer and the renter carry the same file
- ✅ A private calendar feed (Account → Calendar) that Google Calendar, Apple Calendar and
  Outlook can subscribe to: the person's accepted jobs and stays (finished ones stay), from
  30 days ago on, as a pro, customer, host or renter. Off by default; "Get a new link" stops the old
  one, and so does turning it off. The link is signed (HMAC with its own key), no sign-in
- ✅ Migration `20261220210000_calendar_feed`: `User.calendarFeedOn` and
  `User.calendarFeedVersion`. The old `RoomListing.photoUrl` column is still left
- ✅ Fixed "not found" errors that read "… was not found. was not found." (unsubscribe links,
  deleted accounts)
- ✅ Smoke test: downloading the file, turning the feed on, reading it, a new link, turning off

## Phase 24 — Mobile friendly ✅

- ✅ Every page checked at 390px and 360px wide as each kind of user: nothing scrolls sideways
  (an admin host page was 2px too wide)
- ✅ Form fields use 16px text on phones, so iPhones no longer zoom in when one is tapped
- ✅ Room pages: a bar pinned to the bottom of the screen with the price and "Ask for your
  dates" (or sign in, or edit for the host), which slides away when the request form is in view
- ✅ Room search: on phones only the area box shows until "Filters" is tapped
- ✅ Dashboard tabs: all five fit on a phone (icon over label), so Availability and Profile
  aren't hidden off the edge
- ✅ Shorter footer: links in two columns on phones and three on tablets
- ✅ Admin categories: the buttons wrap under each category instead of squeezing its name
- ✅ A pro's Save button sits beside their photo on phones
- ✅ The menu closes with Escape, a tap outside it, or moving to another page; the browser bar
  is tinted to match the header

## Phase 25 — Changing a booking's time ✅

- ✅ Either side can ask for a new time on a pending or accepted booking, until an hour before
  it starts; the new time must be at least an hour off and pass the same checks as a new booking
  (the service's and the pro's hours, time off, other accepted jobs; the booking's own time
  counts as free). The picker offers the booking's free times (`GET /api/bookings/:id/availability`)
- ✅ The booking keeps its time until the other side accepts (`POST /api/bookings/:id/time-change`,
  then `PATCH` with accept, decline or withdraw). One open request per booking: asking again
  replaces your own; the other side's has to be answered first, unless its time has got too close
- ✅ A customer changing a request the pro hasn't accepted moves it at once. A pro offering
  another time for a request works as a counter-offer: accepting it confirms the booking
- ✅ Accepting is checked like accepting a booking (the pro's row is locked), so two jobs can never
  hold the same time. Cancelling, declining or starting a booking closes its open request
- ✅ A move clears the day-before reminder, so it goes again for the new time, unless the time
  was agreed less than a day ahead
- ✅ Emails: a new time was asked for, accepted (with a new calendar file for the customer),
  declined; the pro is told when a customer moves a request. The reminder email says how to ask
- ✅ Booking page: the open request with its buttons, "Ask for a new time" (or "Change time"),
  and the times it was moved from. Lists flag "New time to answer"
- ✅ Migration `20261221090000_booking_time_changes`: the `BookingTimeChange` table (requests
  and the history of moves). The old `RoomListing.photoUrl` column is still left
- ✅ Smoke test: the customer asks for a new time, the pro accepts it, the customer is emailed
  the new calendar file

## Phase 26 — Cancellation rules ✅

- ✅ Each provider picks a policy on their profile: Flexible (free cancellation until 4 hours
  before the job), Standard (24 hours, the default) or Strict (48 hours). It shows on the
  provider page, services and the booking form
- ✅ A booking keeps the window that applied when it was requested, so changing the policy
  later doesn't change existing bookings. Bookings from before this phase have none and are
  never late
- ✅ Cancelling an accepted booking inside the window counts as late, by either side, and needs
  a reason (`PATCH /api/bookings/:id` with `reason`, up to 500 characters; optional otherwise).
  Moving the job moves the window with it. Pending requests can always be cancelled freely
- ✅ The booking records who cancelled, when, why and whether it was late. The other side's
  email gives the reason and says when it was late
- ✅ Counts of late cancellations in the last 12 months: a provider's own on their public
  profile; a customer's, shown only to providers on that customer's bookings (the number only)
- ✅ Booking page: when free cancellation ends, a cancel dialog that asks why (and offers "Ask
  for a new time instead" when it's late), and the cancellation with its reason
- ✅ No fees, since payments are on hold. Terms and privacy policy explain the rules and counts
- ✅ Migration `20261221150000_cancellation_rules`: the `CancellationPolicy` enum, the provider's
  policy, and the booking's window and cancellation fields
- ✅ Smoke test: the pro picks Strict, the customer sees it, a late cancel needs a reason, the
  pro sees the reason and the customer's count
- ✅ Seed: the demo pros use all three policies (Clara is Standard), and two late cancellations
  from the past few weeks show the counts and reasons: a customer's on one of Clara's jobs, and
  Maya's own on a move

## Phase 27 — No-shows ✅

- ✅ Once an accepted job's start time has passed without it being started, either side can
  report that the other didn't turn up (`PATCH /api/bookings/:id` with `no-show` and an optional
  note), from 30 minutes after the start time until 7 days after. The booking becomes "No-show"
  and moves to Past. A started job can't be reported, and only one report is possible
- ✅ An accepted job can no longer be cancelled once its start time has passed, so a no-show
  can't be turned into a cancellation afterwards. Pending requests still can be
- ✅ The side reported can dispute it once, within 7 days, saying what happened
  (`POST /api/bookings/:id/no-show-dispute`). The report stays, with both sides shown; Servo
  doesn't decide who's right
- ✅ Counts for the last 12 months, with how many were disputed: a pro's on their public
  profile, a customer's shown only to pros, next to late cancellations
- ✅ Emails: the side reported is told, with the note and until when to dispute; the reporter
  is told about a dispute. A day after an accepted job that was never started, the pro is asked
  once whether it happened (a reminder, so it can be turned off)
- ✅ Messages stay open for two weeks after a report, so the two sides can sort it out. A
  no-show can't be reviewed, and drops out of calendar feeds
- ✅ Booking page: when a no-show can be reported, a "Report a no-show" dialog, the report with
  any dispute, and a dispute dialog. Terms and privacy policy explain reporting and the counts
- ✅ Migration `20261226090000_no_shows`: the `NO_SHOW` status and the booking's report, dispute
  and reminder fields
- ✅ Seed: Clara reported that a customer didn't turn up; a customer reported Hannah, who
  disputed it. Smoke test: reporting isn't offered before the job's time, and Hannah's profile
  shows her disputed no-show

## Phase 28 — Better search for pros ✅

- ✅ "Free to book": Any time, Today, Tomorrow, This week or a picked day, up to 14 days ahead
  (`availableFrom` and `availableTo` on `GET /api/services` and `GET /api/providers`). A
  service counts if it has a start time that can be booked under the usual rules: the pro's
  hours and the service's, time off, other jobs and an hour's notice. A pro counts if any of
  their matching services does. Days already past on the app's calendar are left out, so a
  visitor a time zone behind still gets results
- ✅ Search results give each service's next free start time in the next 14 days
  (`nextAvailableAt`), shown on its card, and "Soonest available" sorts by it, with services
  that have none last
- ✅ Cancellation policy filter: Flexible only, or Flexible and Standard (`cancellation`). Service
  and pro cards show the pro's policy
- ✅ "Reliable pros only" (`reliable`): leaves out pros with a late cancellation or an
  undisputed no-show reported by a customer in the last 12 months. Disputed reports don't count
- ✅ Every filter on both search pages is kept in the address, so a search can be shared or
  bookmarked and Back returns to it
- ✅ Filtering by time, or sorting by it, looks at up to 300 matching services (or pros) in the
  chosen order (best rated first for "Soonest available"), and works out free times once per
  pro. No migration
- ✅ Tests: the search window and free times (unit), each filter and the sort against a database
  (integration), and in the smoke test the filters, chips, address and sort on seeded pros

## Phase 29 — In-app notifications ✅

- ✅ A bell in the header (desktop and mobile) with the number of unread notifications, checked
  every 30 seconds. Clicking it shows the newest 10, with "Mark all as read" and "See all";
  each one leads to its booking, stay (or its review) or the hosting page, and opening it marks
  it read. `/notifications` lists them all, a page at a time
- ✅ The same events as the emails: requests, accepted, declined, completed and cancelled (late
  ones say so, with the reason), time changes and their answers, no-show reports, disputes and the
  "did this job happen?" check, reviews and replies, stay requests and changes, rooms taken down,
  hosting suspended, and the reminders. Email settings don't turn them off. Password resets and
  email confirmations stay email only, and new messages keep their own counts in the header
- ✅ One notifier sends to both email and the bell (`allOf`), so no use case changed. Saving a
  notification can fail without breaking the action, like an email
- ✅ API: `GET /api/notifications` (newest first, paged, with the unread count),
  `GET /api/notifications/unread-count`, `POST /api/notifications/read` with `{ ids }` or
  `{ all: true }`. Each person only sees and marks their own
- ✅ Kept 90 days (the hourly job deletes older ones). Deleting an account deletes its
  notifications, and other people's about bookings and stays with it, since they name it. The
  privacy policy says so
- ✅ Migration `20261227090000_notifications`: the `Notification` table
- ✅ Tests: what each event puts in whose bell and the fan-out (unit), the routes, marking read,
  paging, pruning and account deletion (integration), and in the smoke test the pro's bell
  counting a new request, opening it to the booking, and the customer's notifications page

## Phase 30 — Book again and repeating jobs ✅

- ✅ "Book again" on finished jobs (done, cancelled, declined or a no-show), in "My bookings" and
  on the booking page: the booking form for the same service with the address, details and
  repeat filled in (`/services/:id/book?again=<booking>`); the customer picks a new time. If the
  service is gone, it offers the pro's other services
- ✅ "Repeat: every week, every 2 weeks or every 4 weeks" when booking (`repeatEveryWeeks`). Each
  time one of its jobs is completed or cancelled, the next request is made on the first job's
  weekday and clock time (in the app's time zone, so it stays put when the clocks change), at
  least half an interval after the last one and with the usual notice. The pro accepts or
  declines each request as usual
- ✅ It stops when either side stops it (`POST /api/bookings/:id/stop-repeating`; the other side
  is told), the pro declines a request, a job is reported as a no-show, the next time isn't free
  (the customer is asked to book again), the service is hidden, or either account is deleted.
  Jobs already booked stay
- ✅ Emails and the bell: the customer is told when the next request is made and when it stops by
  itself; the pro gets the request as usual. Booking pages and lists say how a job repeats
- ✅ Migration `20261228090000_repeat_bookings`: the `BookingSeries` table and `Booking.seriesId`
- ✅ Tests: the next-time rules, including clock changes and moved jobs (unit), the repeat's life
  (next request, skipping a cancelled job, each way it stops, validation, account deletion)
  (integration), and in the smoke test a weekly job's next request, stopping it, and Book again

## Phase 31 — A more polished look ✅

- ✅ 3D motion: cards lean towards the mouse with a soft highlight (`data-tilt`, one listener for
  the page in `components/ui/tilt-layer.tsx`); the hero's collage is a 3D scene whose cards sit at
  different depths, and sways by itself on touch screens; sections swing up into place as they
  scroll in; a glass cube turns in the call to action. Only with a mouse for the tilt, and none of
  it when the visitor asks for less motion
- ✅ Type: headings that grow with the screen (`text-display`, `text-title`), balanced headings and
  paragraphs without a lone last word, a shared section heading with a label (`SectionHeading`),
  and brand-coloured gradient words
- ✅ Search engines: structured data (JSON-LD) for the site and its search box, each pro (ratings,
  reviews, services and prices) and each room (price per month or night), with breadcrumbs; the
  home page's own title, description and canonical link; a web app manifest
- ✅ Phones: categories two to a row, smaller hero cards on narrow screens, and nothing can widen
  the page sideways

## Phase 32 — 3D graphics and visual effects ✅

- ✅ Flowing 3D "silk" drawn with WebGL (`components/visual/aurora.tsx`): one small shader, no
  library. Lit folds that drift and follow the mouse, in a pale and a deep-purple palette. Drawn
  at half resolution, paused off screen and in background tabs, one still frame with reduced
  motion, and the CSS gradient behind it shows where WebGL isn't available
- ✅ Behind the home hero and the call to action, on a new banner for the services, pros and rooms
  pages (`PageHero`, with glass tiles floating at different depths), as the cover of a pro's
  profile, and in a showcase beside the sign-in forms
- ✅ Sign-in, sign-up, password and email-link pages share `AuthShell`: the form on a glass card,
  and on wide screens a dark 3D panel with floating cards. Brand buttons with a shine on hover;
  form fields restyled everywhere
- ✅ A progress bar under the header as the page scrolls, and the header gains a shadow; cards get
  a glowing border that runs round them on hover; brand-coloured scrollbars and focus rings

## Phase 33 — New type and more 3D ✅

- ✅ Type: Bricolage Grotesque for headings, Instrument Serif italic for the highlighted words in
  them, Plus Jakarta Sans for text, all self-hosted by next/font. Review quotes in the italic serif
- ✅ Heading words flip up into place in 3D, one after another, the first time they scroll into
  view (`SplitWords`); only hidden beforehand where scripts run and motion is welcome
- ✅ A glossy 3D orb in the call to action, ray-marched in a WebGL shader (`Orb`): it morphs, turns
  towards the mouse and has a rainbow sheen at its edges; glass chips float around it. The silk
  and the orb share one hook (`use-shader-canvas.ts`) for drawing, pausing and cleaning up
- ✅ Two ribbons of what Servo offers cross in 3D under the hero, sliding opposite ways
  (`MarqueeBand`); icons turn over in 3D on hover; a huge fading "Servo" at the foot of every page
  leans towards the mouse

## Phase 34 — A polished dashboard and bookings ✅

- ✅ Signed-in pages open with `AppBanner`: white text over deep-purple silk. The dashboard's shows
  the pro's photo, today's date and a link to their public profile
- ✅ Dashboard: a glass sidebar with the current page in a gradient pill; stat cards with gradient
  icons that lean towards the mouse; shortcuts to add a service, set hours and edit the profile;
  the profile checklist with a ring that draws itself; softer panels on every dashboard page
- ✅ Bookings: each one a card with a calendar-style date on its photo, tabs as a segmented control,
  status badges with a coloured dot that pulses while a request waits, and a friendlier empty state
- ✅ A booking's page opens with the service's photo as a cover, the status, name and price over it,
  and icons on tiles beside each detail

## Phase 35 — Polished services and profiles ✅

- ✅ A pro's services: a grid of cards with the photo, price and length on it, an Active badge that
  pulses (hidden ones turn grey), and an "Add another service" card at the end
- ✅ Adding or editing a service: four numbered steps (basics, price and length, when it can be
  booked, photo), with the save button in a bar that stays in view
- ✅ A pro's profile form: a live preview of the top of their public page that updates as they type,
  numbered sections, a character count on the bio, and cancellation policies as cards with icons
- ✅ The public profile: a taller silk cover, the photo in a brand-coloured ring, the price in its own
  card, stats on tiles that lean towards the mouse, and a rating summary beside the reviews
- ✅ Service cards and the services search: display-font titles and prices, gradient buttons,
  gradient category chips, a softer search box and a glass filter panel

## Phase 36 — A living neighbourhood on the landing page ✅

- ✅ The flowing silk and the rippling orb are gone from the landing page. In their place, a small
  3D neighbourhood drawn on a canvas: houses pop up out of the ground, service vans drive the
  streets, and a house lights up with a check mark when its pro arrives; houses near the mouse hop
- ✅ Morning colours behind the headline, and the same streets at night in the closing card
- ✅ Lighter than the WebGL silk it replaces: paused off screen, and one still picture for visitors
  who ask for less motion

## Phase 37 — The neighbourhood everywhere ✅

- ✅ The same neighbourhood replaces the silk on every other page: by day behind the services, pros
  and rooms search banners; at night on the dashboard, bookings, sign-in pages and pro profiles
- ✅ Houses shrink in short banners so whole streets still show; text areas fade to plain colour
- ✅ The WebGL shader code is gone: nothing uses it any more

## Phase 38 — Waking up gracefully ✅

The API's host puts it to sleep when it's quiet, and refuses requests for a minute or so after the
next visit. Visitors used to get errors.

- ✅ A small "Waking things up" card shows while the API doesn't answer, and "We're back" when it does
- ✅ Pages and searches wait for it and fill in by themselves, including what the server couldn't
  load on the home page and pro profiles
- ✅ Anything that changes data (signing in, booking, messages) is never sent twice: it says to try
  again. After three minutes the card says Servo isn't answering, and it keeps checking
- ✅ The browser smoke test covers it

## Phase 39 — 3D in every section ✅

Every landing page section used to fade up the same way. Now each has its own movement in 3D.

- ✅ Categories swing open like doors, with their icons on little cubes that roll
- ✅ Featured services are dealt from a deck; recommended pros turn over like business cards
- ✅ How it works has three small 3D scenes: a magnifying glass finds a house, a day rises out of a
  calendar, a van arrives and the lights come on. They turn a little under the mouse
- ✅ Trust & safety has a solid shield with its promises circling it; reviews open like a folding screen
- ✅ Scenes stop while off screen, and are still pictures for visitors who ask for less motion
- ✅ Leaning cards no longer let the page scroll a few pixels sideways

## Phase 40 — 3D on the other pages ✅

- ✅ Search pages: a toolbox, a podium of pros and a furnished room in the banners; results are dealt,
  turn over or open like doors, quicker than on the landing page
- ✅ Stays, hosting, saved and notifications get the night banner, each with its own little scene, like
  the dashboard and bookings
- ✅ A booking shows where the job is: a day picked, confirmed, the van there, done
- ✅ Swiping a room's photos is like turning round inside the room
- ✅ Icons on cubes, sign-in cards and the booking form that open like doors, an open box for empty
  lists, and a small turning cube instead of the loading spinner
- ✅ Terms, privacy, admin and account settings stay still: people go there to read or work
- ✅ Signed in, the menu no longer runs off the side of small laptops

## Next phases (planned)

All planned phases are done. Payments are on hold (below).

## Later / ideas

- Payments
