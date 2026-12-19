# Running Servo in containers

For the hosted setup (web on Vercel, API on Render, database on Neon, deploys from GitHub
Actions), see [hosted.md](hosted.md).

Two images plus Postgres, behind one proxy:

```
browser ──> proxy (Caddy, :8080) ──┬── /       ──> web  (Next.js standalone, :3000)
                                   └── /api/*  ──> api  (Express bundle, :3001) ──> db (Postgres)
```

Serving both from one origin keeps the httpOnly login cookie first-party and means the
browser never needs CORS. The web server calls the API directly over the private network
(`API_INTERNAL_URL`), so one web image works in every environment.

## Quick start (local, production-like)

```bash
cp .env.example .env          # set POSTGRES_PASSWORD and JWT_SECRET (openssl rand -hex 32)
docker compose up --build -d  # builds images, migrates the database, starts everything
docker compose --profile seed run --build --rm seed   # optional: demo providers, customers, bookings and reviews
open http://localhost:8080
node e2e/smoke.mjs            # optional: browser smoke test (needs Chrome)
```

The smoke test plays many people from one IP, faster than the per-IP rate limits allow: start the
stack with `RATE_LIMIT=false docker compose up --build -d` before running it.

To create an admin account (there's no sign-up or seeded admin), run the CLI in the `tools`
image with the password in the environment:

```bash
ADMIN_PASSWORD='a long passphrase' docker compose --profile seed run --build --rm -e ADMIN_PASSWORD seed \
  npm run admin:create -w apps/api -- --email you@example.com --name "Your Name"
```

`docker compose down` stops everything and keeps the data (volume `servo_db-data`);
`docker compose down -v` also deletes the database.

## What runs

| Service   | Image / target                          | Notes |
|-----------|-----------------------------------------|-------|
| `db`      | `postgres:16-alpine`                    | Not published on the host. Use a managed database in production. |
| `migrate` | `apps/api/Dockerfile`, target `tools`   | `prisma migrate deploy`, then exits. The API waits for it. |
| `seed`    | same `tools` image                      | Only with `--profile seed`; `up --build` skips it, so pass `--build` to `run`. Never in production. |
| `api`     | `apps/api/Dockerfile` (`runtime`)       | esbuild bundle + production dependencies, runs as `node`, health check on `/api/health`. |
| `web`     | `apps/web/Dockerfile`                   | Next.js standalone output, runs as `node`. |
| `proxy`   | `caddy:2-alpine` + `deploy/Caddyfile`   | The public port (`HTTP_PORT`, default 8080). |
| `mailpit` | `axllent/mailpit`                       | Catches every email when there's no Resend key; inbox on `127.0.0.1:MAILPIT_PORT` (default 8025). Delivers nothing. |

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | api, migrate, seed | Built by compose from `POSTGRES_PASSWORD`. |
| `JWT_SECRET` | api | At least 32 characters. Changing it signs everyone out. |
| `CORS_ORIGIN` | api | Set from `PUBLIC_URL`. Only matters if the API is called cross-origin. |
| `API_INTERNAL_URL` | web (runtime) | How the Next.js server reaches the API, e.g. `http://api:3001/api`. |
| `NEXT_PUBLIC_API_URL` | web (**build arg**) | Compiled into browser code. Default `/api` (same origin via the proxy). |
| `NEXT_PUBLIC_SITE_URL` | web (**build arg**) | The public address, for `sitemap.xml`, `robots.txt`, canonical links and link previews. Compose sets it from `PUBLIC_URL`. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | web (**build arg**) | Contact address on the privacy and terms pages. Compose sets it from `CONTACT_EMAIL`. |
| `RESEND_API_KEY`, `EMAIL_FROM` | api | Send real email through Resend. Without them emails go to `SMTP_URL`. |
| `SMTP_URL` | api | Default `smtp://mailpit:1025` (the local inbox). Point it at a real SMTP server to send through that instead. |
| `APP_TIME_ZONE` | api | Time zone of providers' working hours (and times in emails), e.g. `Asia/Kathmandu`. Default `UTC`. |
| `PHOTO_PUBLIC_URL` | api | Where uploaded photos are seen. Default `PUBLIC_URL` + `/api/photos`, served by the API from the `photos` volume. |
| `CLOUDINARY_URL` | api | Optional: keep photos in Cloudinary instead (`cloudinary://<api key>:<api secret>@<cloud name>`). |
| `API_SENTRY_DSN` → `SENTRY_DSN` | api | Optional: report unexpected API errors and crashes to Sentry. |
| `WEB_SENTRY_DSN` → `NEXT_PUBLIC_SENTRY_DSN` | web (**build arg**) | Optional: report browser and web-server errors, and CSP violations, to Sentry. |
| `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | api | Optional: keep photos in an S3-compatible bucket (Cloudflare R2, AWS S3) instead, not with `CLOUDINARY_URL`. Then set `PHOTO_PUBLIC_URL` to the bucket's public address. |

Secrets come from the environment at runtime. Nothing secret is baked into an image
(`.dockerignore` excludes every `.env`).

## Going to production

1. **HTTPS is required.** With `NODE_ENV=production` the session cookie is `Secure`, so
   browsers only send it over HTTPS (plain `http://localhost` is the one exception).
   With Caddy, replace `:80` in the Caddyfile with your domain and publish ports 80 and
   443; it obtains certificates automatically. On a platform with its own load balancer,
   route `/api/*` to the API and everything else to the web app instead.
2. **Run migrations on every deploy**, before the new API starts (the `tools` image's
   default command). They are idempotent.
3. **Use a managed Postgres** with backups, or at least back up the `db-data` volume. Back up
   the `photos` volume too, or keep photos in Cloudinary (`CLOUDINARY_URL`) or a bucket
   (`S3_BUCKET`).
4. Health checks: API `GET /api/health` (process) and `GET /api/health/db` (database).
   The API shuts down gracefully on `SIGTERM`, so rolling deploys are safe.
