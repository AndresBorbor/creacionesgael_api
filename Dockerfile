# syntax=docker/dockerfile:1
# Imagen de la API de Creaciones Gael.
#   dev  : tsx en modo watch (docker compose watch sincroniza src/)
#   prod : JavaScript compilado, solo dependencias de producción, usuario sin privilegios
# Las variables (.env) NO van en la imagen: se pasan al ejecutar el contenedor.

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false

# ---------- dependencias (incluye las de desarrollo) ----------
FROM base AS deps
COPY package.json package-lock.json ./
# La CLI de Supabase (devDependency) no se usa dentro del contenedor: se salta su descarga.
RUN --mount=type=cache,target=/root/.npm \
    npm ci --ignore-scripts && npm rebuild esbuild

# ---------- desarrollo ----------
FROM deps AS dev
ENV NODE_ENV=development
COPY tsconfig.json ./
COPY src ./src
EXPOSE 3001
CMD ["npx", "tsx", "watch", "--clear-screen=false", "src/index.ts"]

# ---------- compilación ----------
FROM deps AS build
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---------- dependencias de producción ----------
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --ignore-scripts

# ---------- producción ----------
FROM node:${NODE_VERSION}-alpine AS prod
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3001
COPY --chown=node:node package.json ./
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/salud" >/dev/null || exit 1
CMD ["node", "dist/index.js"]
