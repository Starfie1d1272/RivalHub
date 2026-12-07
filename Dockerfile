# Keep the default in sync with .nvmrc.
ARG NODE_VERSION=26.14.0
FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 RIVALHUB_STANDALONE=1

COPY .nvmrc package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches/ patches/
COPY scripts/prepare-radar-assets.mjs scripts/prepare-radar-assets.mjs
COPY scripts/prepare-brackets-assets.mjs scripts/prepare-brackets-assets.mjs
RUN test "$(node --version)" = "v$(cat .nvmrc)" \
    && npm install --global "$(node -p 'require("./package.json").packageManager')" \
    && pnpm install --frozen-lockfile

COPY . .

ARG RIVALHUB_RELEASE_TAG
ARG RIVALHUB_RELEASE_COMMIT
RUN pnpm build && pnpm build:migrate

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/drizzle/migrations ./drizzle/migrations
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r => { if (!r.ok) process.exitCode = 1 }).catch(() => { process.exitCode = 1 })"]
CMD ["node", "server.js"]
