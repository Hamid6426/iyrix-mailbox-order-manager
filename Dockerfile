ARG NODE_IMAGE=docker.io/library/node:24.22.3-alpine3.24

FROM ${NODE_IMAGE} AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
# The cache mount keeps downloaded packages between builds.
RUN --mount=type=cache,target=/root/.npm npm ci

# Development: source is bind mounted over /app by docker-compose.dev.yml.
FROM deps AS dev
ENV NODE_ENV=development
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

# Production worker: runs the TypeScript sources with tsx.
FROM deps AS worker
ENV NODE_ENV=production
COPY tsconfig.json ./
COPY src ./src
USER node
CMD ["node_modules/.bin/tsx", "src/worker/main.ts"]

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
