# syntax=docker/dockerfile:1
# Servo API. Build from the repo root:
#   docker build -f apps/api/Dockerfile -t servo-api .
# Targets: "runtime" (default, the API server) and "tools" (prisma migrate / seed).

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-slim AS base
WORKDIR /repo

# Package manifests only, so dependency layers stay cached until one changes.
FROM base AS manifests
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/config/package.json packages/config/
COPY packages/contracts/package.json packages/contracts/
COPY packages/database/package.json packages/database/

# Everything needed to build, migrate and seed (includes dev dependencies).
FROM manifests AS deps
RUN npm ci -w apps/api -w packages/database --no-audit --no-fund

FROM deps AS build
COPY apps/api apps/api
COPY packages packages
RUN npm run build -w apps/api

# One-off jobs: database migrations (default) and demo seeding.
FROM build AS tools
WORKDIR /repo/packages/database
CMD ["npx", "prisma", "migrate", "deploy"]

# Production dependencies only. The Prisma CLI (with Studio, TypeScript, React, ...) is an
# optional peer of @prisma/client, so --omit=dev alone keeps it; --omit=optional drops it.
FROM manifests AS prod-deps
RUN npm ci -w apps/api --omit=dev --omit=optional --no-audit --no-fund

FROM node:${NODE_VERSION}-slim AS runtime
ENV NODE_ENV=production \
    PORT=3001
WORKDIR /app
# Same layout as the repo, so the bundle resolves packages exactly as it does in development.
COPY --from=prod-deps /repo/node_modules ./node_modules
COPY --from=prod-deps /repo/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /repo/apps/api/package.json ./apps/api/
COPY --from=build /repo/apps/api/dist ./apps/api/dist
# Uploaded photos when no bucket is configured (PHOTO_DIR); mount a volume here to keep them.
RUN mkdir -p /app/photos && chown node:node /app/photos
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "--enable-source-maps", "apps/api/dist/server.mjs"]
