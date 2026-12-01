FROM node:22-bookworm-slim AS build

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/web/package.json apps/web/
RUN pnpm --filter web... install --frozen-lockfile

COPY packages/contracts/ packages/contracts/
COPY apps/web/ apps/web/

ARG NEXT_PUBLIC_YANDEX_MAPS_KEY
ENV NEXT_OUTPUT_STANDALONE=1 \
    NEXT_PUBLIC_API_URL=/api \
    NEXT_PUBLIC_USE_MOCKS=false \
    NEXT_PUBLIC_YANDEX_MAPS_KEY=${NEXT_PUBLIC_YANDEX_MAPS_KEY}

RUN pnpm --filter @tuda-suda/contracts build && pnpm --filter web build

FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/apps/web/.next/standalone/ ./
COPY --from=build --chown=node:node /app/apps/web/.next/static/ ./apps/web/.next/static/
COPY --from=build --chown=node:node /app/apps/web/public/ ./apps/web/public/

USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
