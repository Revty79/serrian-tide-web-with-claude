# The website for a server with Docker. ./serrian builds and runs it; see docs/SERVER.md.
# Nothing private goes in: settings arrive when it starts, and data lives in folders outside it.
FROM node:24-bookworm-slim AS packages
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM packages AS build
COPY . .
# GitHub already checked the types. Skipping that here keeps the build within a small server's memory.
# The code won't load without these settings. Nothing connects while building, and they aren't kept.
RUN SERRIAN_NEXT_DIR=.next-a SERRIAN_BUILD_SEQUENTIAL_CHECKS=1 NEXT_TELEMETRY_DISABLED=1 \
 DATABASE_URL=postgresql://nobody@127.0.0.1:1/serrian_tide_claude BETTER_AUTH_SECRET=only-while-building-this-image-0000 BETTER_AUTH_URL=http://localhost:3200 \
 node node_modules/next/dist/bin/next build \
 && rm -rf .next-a/cache && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
# Backups and the Migration Center use PostgreSQL's own programs, of the same version as the database.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates postgresql-common \
 && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
 && apt-get install -y --no-install-recommends postgresql-client-18 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app ./
# These are mounted from the server. The site runs as the person who installed it, whoever that is.
RUN mkdir -p .local storage .next-a/cache && chmod 777 .local storage .next-a/cache
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOST=0.0.0.0 PORT=3200 HOME=/tmp SERRIAN_POSTGRES_BIN=/usr/lib/postgresql/18/bin
USER node
EXPOSE 3200
CMD ["node", "tools/serve.mjs", "start"]
