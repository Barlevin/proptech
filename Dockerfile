FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @proptech/api exec prisma generate \
  && pnpm build \
  && test -f apps/api/dist/server.js && test -f apps/web/dist/index.html

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

# The API serves the built web app from ../web/dist and stores uploads in ./uploads, relative to apps/api.
WORKDIR /app/apps/api
VOLUME ["/app/apps/api/uploads"]

# start:demo runs migrations, seeds only an empty database, then starts the server.
CMD ["pnpm", "start:demo"]
