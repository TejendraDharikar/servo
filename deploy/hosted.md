# Running Servo on Vercel, Render and Neon

```
browser ──> servo.tejendradharikar.com.np       (Vercel: Next.js web app)
        └─> api.servo.tejendradharikar.com.np   (Render: Express API, Docker) ──> Neon (Postgres)
```

The API gets its own subdomain under the same site, so the sign-in cookie stays first-party:
browsers send it from `servo.` to `api.servo.` without third-party cookie rules getting in
the way.

Every push to `main` runs CI, and nothing else: production only changes when you open
**Actions > Deploy production > Run workflow**. That workflow (`.github/workflows/deploy.yml`)
first refuses any commit whose CI didn't pass (both the tests and the browser smoke test), then
migrates Neon, deploys the API on Render and the web app on Vercel, all from that one commit.
To roll back, run it again with an older commit in "Branch, tag or commit to deploy"
(migrations aren't undone, so they must keep older code working: add first, remove later).

## 1. Neon (database)

Use the project you already have, with two branches:

| Branch | Used by |
|---|---|
| `main` (production) | Render and the Deploy workflow |
| `dev` | your machine (`apps/api/.env`) |

From **Connect** on the `main` branch, copy two connection strings (Neon shows the password
once; keep them in a password manager):

- **Pooled** (host contains `-pooler`): for the running API on Render.
- **Direct** (no `-pooler`; turn pooling off in the Connect dialog): for migrations, which
  need a session. This one goes in GitHub.

Both end in `?sslmode=require`.

Bring production up to date once now (the Deploy workflow does it from then on):

```bash
DATABASE_URL='<main, direct>' npm run migrate:deploy -w packages/database
```

Don't run the seed against production: it creates demo accounts whose password is
`password123`. Create your admin instead:

```bash
DATABASE_URL='<main, direct>' ADMIN_PASSWORD='a long passphrase' \
  npm run admin:create -w apps/api -- --email you@example.com --name "Your Name"
```

A variable set on the command line wins over `apps/api/.env`, so this writes to production,
not to `dev`.

## 2. Render (API)

**New > Web Service**, connect the GitHub repo, then:

| Setting | Value |
|---|---|
| Language | Docker |
| Branch | `main` |
| Root Directory | *(empty)* |
| Dockerfile Path | `./apps/api/Dockerfile` |
| Docker Build Context Directory | `.` |
| Health Check Path | `/api/health` |
| Auto-Deploy | **Off** (only the Deploy workflow deploys, after migrating) |

**Environment** (secrets as plain env vars; Render keeps them out of the build logs):

| Key | Value |
|---|---|
| `DATABASE_URL` | Neon `main`, **pooled** |
| `JWT_SECRET` | `openssl rand -hex 32`; not the one you use locally |
| `CORS_ORIGIN` | `https://servo.tejendradharikar.com.np` |
| `TRUST_PROXY` | `1` to start; check it in step 6 |
| `PORT` | `3001` |
| `LOG_LEVEL` | `info` |
| `APP_URL` | `https://servo.tejendradharikar.com.np` (links in emails) |
| `APP_TIME_ZONE` | `Asia/Kathmandu` (providers' working hours, booking times in emails) |
| `RESEND_API_KEY` | from Resend, see below; leave it out and emails only go to the log |
| `EMAIL_FROM` | `Servo <notifications@servo.tejendradharikar.com.np>` |
| `CLOUDINARY_URL` | from Cloudinary, see below; without it uploaded photos are lost on every deploy |
| `SENTRY_DSN` | the API project's DSN from Sentry, see below; leave it out and errors only go to the log |

`NODE_ENV=production` comes from the image, which makes the sign-in cookie `Secure`.

**Settings > Custom Domains**: add `api.servo.tejendradharikar.com.np`. At your DNS provider
add the record Render shows (a `CNAME` from `api.servo` to `<your-service>.onrender.com`).
Render issues the certificate once DNS resolves.

**Settings > Deploy Hook**: copy the URL for GitHub (step 4). Treat it as a secret: anyone
with it can trigger deploys.

On the free plan the API sleeps after 15 minutes without traffic, and the first request after
that takes up to a minute. Rate-limit counters are in memory, so they reset on each deploy or
restart.

### Emails (Resend)

Servo emails people about booking and stay requests, accepts, declines, cancellations and
finished jobs, and hosts when an admin takes down a room or suspends hosting.

1. Sign up at [resend.com](https://resend.com). The free plan sends 3,000 emails a month,
   100 a day.
2. **Domains > Add domain**: `servo.tejendradharikar.com.np`. Resend lists a few DNS records
   (DKIM `TXT`, an `MX` and an SPF `TXT` on a `send.` subdomain).
3. In Cloudflare, add each record exactly as shown, proxy status **DNS only**. Back in Resend,
   click **Verify**; it usually takes a few minutes.
4. **API Keys > Create**: permission **Sending access**, domain `servo.tejendradharikar.com.np`.
   Copy it into Render as `RESEND_API_KEY` (it's shown once), set `EMAIL_FROM`, and save;
   Render redeploys.
5. Check: make a booking with a second account. The pro should get "New booking request".
   Resend's **Emails** page shows each email and whether it was delivered. If nothing
   arrives, the Render logs show `Email failed to send` with Resend's reason.

A failed email never fails the request: the booking still goes through.

Emails about messages, reminders and reviews end with an unsubscribe link and carry the
`List-Unsubscribe` headers, so Gmail and others show their own Unsubscribe button. The links
are signed with `JWT_SECRET`: changing it stops links in old emails working (people can still
use the account page).

### Photos (Cloudinary)

Profile, service and room photos are uploaded to the API. Render's disk is wiped on every
deploy, so on Render they must go somewhere else. Without that, the API keeps them on the disk
and logs a warning at start-up, and they disappear at the next deploy.

1. Sign up at [cloudinary.com](https://cloudinary.com); the free plan is plenty to start.
2. In the Cloudinary console, open **Settings > API Keys** (or the dashboard) and copy the
   **API environment variable**: `cloudinary://<api key>:<api secret>@<cloud name>`. It
   contains the API secret, so paste it only into Render, never into code or chat.
3. In Render, set `CLOUDINARY_URL` to that value (with or without the leading
   `CLOUDINARY_URL=`) and save; Render redeploys. The API won't start if the value isn't in
   that form, and the log says "Photos are stored in Cloudinary" when it is.
4. Check: upload a profile photo in the dashboard. It should appear, its address should start
   with `https://res.cloudinary.com/`, and the console's Media Library shows it with a public
   id under `servo/`.

Uploads are signed with the secret on the API, so browsers never see it and nobody can upload
to the account without going through Servo's checks.

Once an hour the API also deletes photos nobody has used for a day (never saved, replaced, or
left by a deleted service or room), with the same key. The log says "Photo sweep done" when it
deleted something, and warns if Cloudinary refused.

**Moving to Cloudflare R2 later:** create a bucket with a public custom domain and an
**Object Read & Write** token, then set `S3_BUCKET`, `S3_ENDPOINT`
(`https://<account id>.r2.cloudflarestorage.com`), `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY` and `PHOTO_PUBLIC_URL` (the bucket's domain), and remove
`CLOUDINARY_URL`; the API refuses to start with both. Photos uploaded before keep their
Cloudinary addresses and still load, but unused ones are no longer deleted from Cloudinary.
The token must allow deletes (Object Read & Write does), for the hourly photo sweep.

The browser shrinks photos to at most 1600 px and re-encodes them, which also removes
metadata such as location. The API accepts only JPEG, PNG and WebP up to 5 MB, and checks
the file's actual bytes, not its name or the type the browser reports.

### Error tracking (Sentry)

Unexpected errors go to the logs. With Sentry they also arrive as alerts, grouped, with the
stack trace. Without it, you only find out when you go looking.

1. Sign up at [sentry.io](https://sentry.io); the free plan is enough to start. Create two
   projects: **Node.js** (call it `servo-api`) and **Next.js** (`servo-web`).
2. For each project, copy the DSN from **Settings > Client Keys (DSN)**. A DSN only lets
   someone send errors in, so it's fine in browser code, but keep it out of the repository
   anyway.
3. In Render set `SENTRY_DSN` to the `servo-api` DSN. In Vercel set `NEXT_PUBLIC_SENTRY_DSN`
   to the `servo-web` DSN, then redeploy (it's compiled into the build).
4. Optional, for readable browser stack traces: in Sentry create an auth token (**Settings >
   Auth Tokens**, scope `project:releases`) and set `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` (the
   organization slug) and `SENTRY_PROJECT` (`servo-web`) in Vercel. Builds then upload source
   maps. Treat the token as a secret.
5. In each project, open **Settings > Security & Privacy** and turn on **Prevent Storing of
   IP Addresses**. The SDKs don't send IPs, but Sentry can record the address a report came
   from, and browsers send CSP reports (below) straight to Sentry, without the SDK.
6. Check: the Render log says "Errors are reported to Sentry". In the browser console on the
   live site, run `setTimeout(() => { throw new Error("Sentry test") })`; the error should
   show up in the `servo-web` project within a minute.

What's sent is limited on purpose: the error, the request's method and path (no query string),
the request id from the logs, browser and device, and, for signed-in users, their account id.
No names, emails, IP addresses, cookies, request bodies or local variables. The privacy policy
says the same. With `NEXT_PUBLIC_SENTRY_DSN` set, browsers also send Content-Security-Policy
violations to the `servo-web` project, so a policy that blocks something legitimate shows up
there too. The browser writes those reports itself, so they carry the full page URL, query
string included. No page puts a secret in its query string; keep it that way.

## 3. Vercel (web)

In the project you already have, **Settings > Environment Variables** (Production):

| Key | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://api.servo.tejendradharikar.com.np/api` |
| `API_INTERNAL_URL` | `https://api.servo.tejendradharikar.com.np/api` |
| `NEXT_PUBLIC_SITE_URL` | `https://servo.tejendradharikar.com.np` (the public address, for the sitemap and link previews; without it Vercel's production domain is used) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | the address for data and account requests |
| `NEXT_PUBLIC_SENTRY_DSN` | the web project's DSN from Sentry (see "Error tracking" below); optional |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | optional: uploads source maps so browser errors show the original code |

`NEXT_PUBLIC_*` values are compiled in at build time, so redeploy after changing them.

Preview deployments (`*.vercel.app`) can't sign in against the production API: CORS only
allows the real domain. That's intended.
They also tell search engines to stay away (`robots.txt` disallows everything there), so
only the production site is indexed.

Production deploys come from the Deploy workflow, not from Vercel's Git integration:
`apps/web/vercel.json` turns off Vercel's own deploys of `main`
(`"git": { "deploymentEnabled": { "main": false } }`). Pull request previews keep working.
Vercel reads that file from the project's **Root Directory** (Settings > Build and
Deployment): if that is the repository root rather than `apps/web`, move the file there.

For the workflow, create a token (**Account Settings > Tokens**) and note the IDs: the team's
or account's ID (**Settings > General**) and the project's (project **Settings > General >
Project ID**). They go in GitHub (step 4).

## 4. GitHub (pipeline)

**Settings > Environments > New environment** `production`:

| Kind | Name | Value |
|---|---|---|
| Secret | `NEON_DATABASE_URL_UNPOOLED` | Neon `main`, **direct** |
| Secret | `RENDER_DEPLOY_HOOK_URL` | from Render |
| Secret | `VERCEL_TOKEN` | from Vercel |
| Secret | `VERCEL_ORG_ID` | from Vercel |
| Secret | `VERCEL_PROJECT_ID` | from Vercel |
| Variable | `API_HEALTH_URL` | `https://api.servo.tejendradharikar.com.np/api/health` |
| Variable | `WEB_URL` | optional: `https://servo.tejendradharikar.com.np`, checked after deploying |

In the same screen you can add yourself under **Required reviewers**, so every production
deploy waits for your approval.

**Settings > Branches > Add rule** for `main`:

- Require a pull request (no approvals needed when you work alone: GitHub doesn't let you
  approve your own).
- Require both CI checks to pass: "Lint, types, unit and integration tests, build" and
  "Browser smoke test (Docker stack)".
- Do not allow bypassing the rules (enforce for admins), so nothing merges before the smoke
  test finishes.

To deploy: **Actions > Deploy production > Run workflow**, keep `main` (or give a branch, tag
or commit), and run. The "Run workflow" button uses the copy of `deploy.yml` on `main`.

## 5. Order of the first deploy

1. Neon: migrate `main` and create your admin (step 1).
2. Render: create the service with the settings above and deploy once by hand.
   `https://<service>.onrender.com/api/health` should answer `{"success":true,...}`.
3. DNS and Render custom domain; wait for the certificate.
4. Vercel: set the variables and redeploy.
5. GitHub: environment, secrets, branch rule. Merge to `main`, wait for CI, then run
   **Deploy production**.

## 6. Check it works

- Open the site, sign up, sign out, sign in. If sign-in "works" but you're signed out again on
  the next page, the cookie isn't reaching the API: check `CORS_ORIGIN` (exact origin, no
  trailing slash) and that the API is on the `api.servo.` subdomain, not `onrender.com`.
- `/admin` with your admin account.
- **`TRUST_PROXY`.** Rate limits count per visitor IP, so the API must see the visitor's
  address, not Render's proxy. Each response says how many requests are left:

  ```bash
  curl -sI https://api.servo.tejendradharikar.com.np/api/categories | grep -i '^ratelimit:'
  # RateLimit: "300-in-1min"; r=299; t=60
  ```

  - Run it twice from your laptop, then once from another network (say, a phone hotspot).
    The other network should start again near `r=299`. If it carries on counting down from
    your laptop's number, everyone shares one limit: raise `TRUST_PROXY` by one and redeploy.
  - Then send a made-up address: `curl -sI -H 'X-Forwarded-For: 203.0.113.9' <same URL>`. If
    that starts a fresh count, visitors can dodge the limits: lower `TRUST_PROXY` by one.
