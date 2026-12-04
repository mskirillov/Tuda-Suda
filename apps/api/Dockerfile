FROM node:22-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/api/package.json apps/api/
RUN pnpm --filter api... install --frozen-lockfile

COPY packages/contracts/ packages/contracts/
COPY apps/api/ apps/api/
RUN pnpm --filter @tuda-suda/contracts build \
    && pnpm --filter api exec prisma generate \
    && pnpm --filter api build \
    && chmod -R a+rX /app

ENV NODE_ENV=production
WORKDIR /app/apps/api
USER node
EXPOSE 4000

ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
CMD ["sh", "-ec", "./node_modules/.bin/prisma migrate deploy; if [ \"$SEED_DEMO_PLACES\" = true ]; then node --experimental-strip-types prisma/seed.ts --missing-only; fi; exec node dist/main.js"]
