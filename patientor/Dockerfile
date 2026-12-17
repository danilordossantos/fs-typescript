# syntax=docker/dockerfile:1
# Patientor: one image with the backend API and the built frontend (Full Stack
# Open part 3 style). Build context: the patientor/ folder (see .dockerignore).

# ---------- 1. Frontend: Vite production build ----------
# NODE_ENV is not set in the build stages on purpose: npm ci must install
# devDependencies (vite, typescript), and Vite builds for production anyway.
FROM node:24-slim AS frontend
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---------- 2. Backend: compile TypeScript to JavaScript ----------
FROM node:24-slim AS backend
WORKDIR /build/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/ ./
# tsc typechecks and emits dist/ (tsconfig.build.json); then the devDependencies
# (typescript, drizzle-kit, eslint...) are removed from node_modules.
RUN npm run build && npm prune --omit=dev

# ---------- 3. Runtime ----------
FROM node:24-slim
# Production mode: the testing routes (/api/testing) are only registered when
# NODE_ENV=test, so they never exist in this image.
ENV NODE_ENV=production \
    PORT=3001 \
    FRONTEND_DIST=/app/public
WORKDIR /app

COPY --from=backend /build/backend/package.json /build/backend/package-lock.json ./
COPY --from=backend /build/backend/node_modules ./node_modules
COPY --from=backend /build/backend/dist ./dist
# SQL migrations, applied by the release_command (npm run db:migrate:prod).
COPY --from=backend /build/backend/drizzle ./drizzle
COPY --from=frontend /build/frontend/dist ./public

# The files stay owned by root (read-only for the app); the process runs as the
# unprivileged "node" user that the official image provides.
USER node
EXPOSE 3001

# Plain node (no npm wrapper) so SIGTERM from Fly reaches the server directly.
CMD ["node", "dist/src/index.js"]
