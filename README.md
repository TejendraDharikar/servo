# Servo

**Trusted local help, booked in minutes.**

Servo is a marketplace for local services. Customers find cleaners, plumbers, electricians,
painters, appliance technicians and movers near them, see clear prices and honest reviews,
and book a time. Providers get a simple place to be found and to run their jobs.

## Why we're building Servo

Finding someone reliable to fix a leak or deep-clean a flat still mostly runs on word of
mouth. You ask around, call a few numbers, can't compare prices, and have no real idea
whether the person who turns up is any good. On the other side, skilled independent
workers struggle to get found without paying for ads or giving a big cut to an agency.

Servo exists to close that gap:

- **Trust you can check.** A review can only be written by a customer whose booking was
  actually completed, one per job. Ratings and job counts come from real records, never
  typed-in numbers.
- **Clear prices up front.** Every service shows its price, and the price agreed at booking
  is the price kept.
- **Fair to providers.** Independent professionals run their own listing, accept the jobs
  they want, and build a reputation that belongs to them.
- **Simple for everyone.** Search, book, track and review in a few steps, on any device.

## Rooms for rent

Servo's second side: **rooms for rent**. People with a spare room list it, and people who
need somewhere to live find it and rent it: students, people who moved city for work,
anyone between homes. It's about putting unused space to work and making it easier, and
safer, to find a place to stay.

Any Servo account can host, so a renter's or host's history stays with one person instead
of starting fresh on a new account. Rooms are rented by the month or by the night. The exact
address and both phone numbers stay private until the host accepts a request, and once a
host accepts some dates, nobody else can be accepted for the same nights.

## What works today

- **Discover:** browse and search services and providers by category, area, price and rating.
  Narrow it to pros free today, tomorrow, this week or on a day you pick, to Flexible (or
  Flexible and Standard) cancellation, or to reliable pros: no late cancellations and no
  undisputed no-shows in the past year. Every service card shows when it's next free and the
  pro's policy, and "Soonest available" sorts by it. Filters stay in the address, so a search
  can be shared and Back returns to it.
- **Book:** pick a date, then one of the start times the provider is free (their working
  hours, minus time off and jobs they've accepted); the provider accepts or declines, starts
  and completes the job; either side can cancel early on. A provider can't accept two jobs
  that overlap.
- **Book again and repeat:** "Book again" on a finished job opens the booking form with the
  address and details filled in. A job can repeat every week, 2 weeks or 4 weeks: each time one
  is done or cancelled, the next is requested for the same day and time, and the pro accepts it
  as usual. Either side can stop it.
- **Change the time:** either side can ask for a new time until an hour before the job; the
  booking keeps its time until the other side accepts. A customer can move a request the
  provider hasn't accepted yet straight away, and a provider can offer another time for a
  request instead of declining it.
- **Cancellation rules:** each provider picks a policy, shown on their profile and when you
  book: free cancellation until 4 (Flexible), 24 (Standard) or 48 hours (Strict) before the
  job. Cancelling an accepted job later than that needs a reason and counts as late. A
  provider's late count for the past year shows on their profile, and providers see a
  customer's count on their requests. There are no fees, since Servo takes no payments.
- **No-shows:** once an accepted job's time has passed without it starting, either side can
  report that the other didn't turn up. The other side can dispute it once, with their side
  shown next to the report. Counts for the past year, marked when disputed, show next to late
  cancellations. A day after a job that never started, the pro is asked whether it happened.
- **Review:** after a completed job, the customer rates it from 1 to 5 stars and can add a
  comment. Reviews appear on the provider's public profile. The customer can edit or delete
  their review later (edits are marked), and the provider can reply publicly; each side gets
  an email about the other's review or reply.
- **Reminders:** the day before a job or move-in, both sides get an email; a few days after a
  job or stay, whoever hasn't reviewed it gets one reminder.
- **Notifications:** a bell in the header counts unread updates on your bookings and stays
  (requests, answers, time changes, cancellations, no-shows, reviews, reminders) and lists
  the newest; each one leads to its booking or stay. They're kept 90 days.
- **Messages:** the customer and pro (or renter and host) can message each other on a booking
  or stay, from the request until 14 days after it's done. New messages are emailed, counted
  in the nav and marked "Seen" once read.
- **Email settings:** emails about messages, reminders and reviews can each be turned off on
  the account page, or with the unsubscribe link at the bottom of each one (mail apps' own
  Unsubscribe button works too). Emails about the account, bookings and stays always arrive.
- **Provider dashboard:** profile, services (create, edit, hide, delete, with how long each
  job takes, and optionally only on some days or at some times), working hours with breaks,
  time off, and incoming bookings.
- **Search engines:** `sitemap.xml` (pros, rooms, categories), `robots.txt`, a title and
  description on every page, and link previews with the pro's or the room's photo.
- **Error tracking:** unexpected errors in the API, the web server and browsers go to Sentry
  when it's set up (no personal details), and every page sends a Content-Security-Policy.
- **Photos:** upload profile, service and room photos from your device. They're resized in
  the browser and stored in Cloudinary or a bucket (Cloudflare R2 or S3), or on the API's
  disk locally. Photos nobody uses (never saved, replaced, or left by a deleted service or
  room) are deleted from storage a day later by an hourly sweep in the API.
- **Room photos:** up to 8 per room, uploaded several at a time. The host orders them and
  picks the cover (shown on cards and in link previews); the room page has a swipeable
  gallery with thumbnails.
- **Saved:** a heart on every pro and room saves it to a private "Saved" page (up to 200 of
  each). Signed out, the heart leads to sign-in and back.
- **Calendar:** accepted bookings and stays have "Add to calendar" (a calendar file, also
  attached to the "accepted" email). In account settings anyone can turn on a private link
  that Google Calendar, Apple Calendar or Outlook subscribes to, with all their accepted jobs
  and stays; a new link stops the old one.
- **Rooms:** search rooms by area, price, stay type, room type and move-in date. Ask a host
  for your dates with a short introduction; they accept or decline, then mark the stay
  started and ended. Either side can cancel before it starts.
- **Stay reviews:** after a stay ends, the renter reviews the room and the host reviews the
  renter. Neither sees the other's review until both have written one (or 14 days pass),
  so reviews stay honest. Rooms show their ratings; hosts see a renter's past reviews from
  other hosts before accepting.
- **Deposits and agreements:** a guide at `/rooms/guide`. Each stay keeps the price, deposit and
  house rules the renter saw when asking. Once accepted, both sides get a printable agreement
  summary (`/stays/:id/agreement`) and next steps on the stay page. Servo doesn't take
  payments or hold deposits.
- **Report a room:** signed-in users can flag a room as a scam, misleading, unsafe,
  discriminatory or inappropriate. The host never learns who reported it.
- **Admin area (`/admin`):** a queue of reported rooms, most reported first. Admins take a
  room down (the host sees why), restore it, or dismiss the reports; verify hosts and pros;
  and suspend or restore someone's hosting. They also manage categories: add, rename, reorder,
  hide (no new services join; existing ones keep working) or delete an empty one. Every
  decision is kept in a history.
- **Hosting:** any account can become a host (a short profile and a phone number), list
  rooms (monthly or nightly), hide or edit them, and answer requests.
- **Accounts:** sign up as a customer or a provider; sessions use a secure cookie. Sign-up
  emails a "confirm your email" link: pros and hosts need it before their services or rooms
  go public, and a bar at the top of every page reminds them (with "Send it again"). Forgot
  your password? `/forgot-password` emails a link that works once, for an hour, and signs you
  out everywhere else.

Progress and next steps are tracked phase by phase in [ROADMAP.md](ROADMAP.md).

## Tech stack

| Part | Technology |
| --- | --- |
| Web app (`apps/web`) | Next.js 16 (App Router), React 19, Tailwind CSS 4, TanStack Query |
| API (`apps/api`) | Express 5, TypeScript, clean architecture (domain / application / infrastructure / presentation), Zod |
| Database (`packages/database`) | PostgreSQL with Prisma 7 (local Postgres, Docker, or Neon) |
| Shared types (`packages/contracts`) | Request and response types used by both apps |
| Deployment (`deploy/`) | Docker images and a Docker Compose stack behind Caddy |

## Run it locally

Requirements: Node.js 22+, and PostgreSQL 16 (local, Docker, or a [Neon](https://neon.com) branch).

```bash
npm install

# 1. Configure the API and the database package
cp apps/api/.env.example apps/api/.env                   # set DATABASE_URL and JWT_SECRET
cp packages/database/.env.example packages/database/.env # same database, direct connection

# 2. Create the tables and load demo data
npm run db:migrate
npm run db:seed

# 3. Start the web app (http://localhost:3000) and the API (http://localhost:3001)
npm run dev
```

Demo accounts (password `password123`):

- Provider: `clara.vance@servo.demo` (also hosts a garden studio)
- Customer: `priya.raman@servo.demo` (has asked Emily for a room)
- Host: `emily.chen@servo.demo` (a customer who hosts; has a request waiting)

Without `RESEND_API_KEY` the API doesn't send email. With `SMTP_URL=smtp://localhost:1025` in
`apps/api/.env` and a local [Mailpit](https://mailpit.axllent.org) running, every email lands in
its inbox (http://localhost:8025), e.g. the sign-up and "Forgot password?" links. Otherwise
they're logged: set `LOG_LEVEL=debug` to see their text. The Docker stack includes Mailpit.

There is no demo admin, so a deployed stack never has an admin with a known password.
Create one with the CLI (the password comes from the environment, at least 12 characters):

```bash
ADMIN_PASSWORD='a long passphrase' npm run admin:create -- --email you@example.com --name "Your Name"
```

To run everything in containers instead (database, API, web app and proxy on
http://localhost:8080), see [deploy/README.md](deploy/README.md):

```bash
cp .env.example .env   # set POSTGRES_PASSWORD and JWT_SECRET
docker compose up --build -d
docker compose --profile seed run --build --rm seed
```

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Web app and API with live reload |
| `npm run build` | Production builds of every workspace |
| `npm run lint` | Lint and type checks (also run in CI on every push) |
| `npm run db:migrate` | Apply schema changes in development (creates migrations) |
| `npm run db:seed` | Load or refresh the demo data (safe to repeat) |
| `npm run admin:create` | Create an admin account (`--email`, `--name`, password in `ADMIN_PASSWORD`) |
| `npm run db:studio` | Browse the database in Prisma Studio |
| `npm test` | API unit tests (no database needed) |
| `npm run test:integration` | API integration tests against a throwaway Postgres (see [apps/api/test/README.md](apps/api/test/README.md)) |
| `npm run test:e2e` | Browser smoke test of the main flows (needs Chrome; defaults to the Docker stack; set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to include the admin area) |

## Project layout

```
apps/
  api/          Express API: domain rules, use cases, Prisma repositories, HTTP layer
  web/          Next.js web app
packages/
  contracts/    Shared API types
  database/     Prisma schema, migrations and generated client
deploy/         Caddy config and deployment notes
e2e/            Browser smoke test
ROADMAP.md      What's built and what's next
```
