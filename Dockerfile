FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN pnpm install --frozen-lockfile

FROM deps AS api-build
COPY backend/ backend/
RUN pnpm --filter @undc/backend run build && \
    cp -r backend/src/migrations backend/dist/ && \
    pnpm --filter @undc/backend deploy --legacy --prod /release

FROM deps AS web-build
COPY frontend/ frontend/
ENV DOCKER_BUILD=true API_INTERNAL_URL=http://undc-api:4000
RUN pnpm --filter @undc/frontend run build

FROM base AS web
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=web-build --chown=node:node /app/frontend/.next/standalone/ ./
COPY --from=web-build --chown=node:node /app/frontend/.next/static/ frontend/.next/static/
COPY --from=web-build --chown=node:node /app/frontend/public/ frontend/public/
USER node
EXPOSE 3000
CMD ["node", "frontend/server.js"]

FROM base AS api
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000
COPY --from=api-build /release/node_modules/ node_modules/
COPY --from=api-build /app/backend/package.json ./
COPY --from=api-build /app/backend/dist/ dist/
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
