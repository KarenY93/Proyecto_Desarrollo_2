# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app

ARG API_URL=http://localhost:3000
ARG APP_VERSION=0.1.0
ARG GIT_COMMIT=local

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && \
    printf '{"apiUrl":"%s","version":"%s","commit":"%s"}\n' "$API_URL" "$APP_VERSION" "$GIT_COMMIT" \
      > /app/dist/frontend/browser/config.json

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:80/ || exit 1
