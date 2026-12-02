FROM node:22-bookworm-slim

RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/mcp/package.json apps/mcp/
RUN pnpm --filter mcp... install --frozen-lockfile

COPY packages/contracts/ packages/contracts/
COPY apps/mcp/ apps/mcp/
RUN pnpm --filter @tuda-suda/contracts build && pnpm --filter mcp build

ENV NODE_ENV=production
ENV MCP_HOST=0.0.0.0
WORKDIR /app/apps/mcp
USER node
EXPOSE 4100
CMD ["node", "dist/server.js"]
