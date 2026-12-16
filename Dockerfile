# syntax=docker/dockerfile:1

FROM node:26-bookworm-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Usar la versión exacta declarada por el proyecto en ambas etapas.
RUN npm install --global "$(node -p 'require("./package.json").packageManager')" \
    && mkdir -p /pnpm && chown node:node /pnpm

FROM base AS build

ENV NUXT_TELEMETRY_DISABLED=1

RUN pnpm fetch

# El postinstall genera Prisma y prepara Nuxt, por lo que necesita el proyecto.
COPY . .
RUN export DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    && pnpm install --offline --frozen-lockfile \
    && pnpm run build

FROM base AS runtime

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    NUXT_UPLOADS_DIR=/app/uploads

# Prisma CLI y tsx se necesitan también al arrancar.
COPY --from=build /app/prisma.config.ts ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/scripts/migrate-uploads.ts /app/scripts/migrate-resumes.ts ./scripts/
COPY --from=build /app/server/generated/prisma ./server/generated/prisma
COPY --from=build /app/server/utils/prisma.ts /app/server/utils/uploads.ts /app/server/utils/resume-storage.ts ./server/utils/
COPY --from=build /app/.output ./.output

RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node

EXPOSE 3000

# db:deploy también migra las rutas de archivos antes de ejecutar Prisma.
CMD ["sh", "-ec", ": \"${DATABASE_URL:?Falta DATABASE_URL}\"; : \"${NUXT_JWT_SECRET:?Falta NUXT_JWT_SECRET}\"; pnpm run db:deploy; if [ \"${SEED_DATABASE:-false}\" = \"true\" ]; then pnpm run db:seed; fi; exec node .output/server/index.mjs"]
