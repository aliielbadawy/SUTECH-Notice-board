# =============================================================================
# SUTech Course Notice Board - frontend image (multi-stage)
#
#   docker build -t sutech-notice-board-frontend ./frontend
#
# Stage 1: build the React/Vite app with Node.js 20.
# Stage 2: serve the static files with unprivileged Nginx (port 8080, non-root)
#          and reverse-proxy /api to the backend.
#
# The built JavaScript only uses RELATIVE /api URLs. The backend location is
# set at container start through BACKEND_HOST / BACKEND_PORT, so the same image
# works in Docker Compose, Kubernetes and the hybrid deployment.
# =============================================================================

# ---------- Stage 1: build ----------
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# ---------- Stage 2: runtime ----------
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

# Defaults for Docker Compose (service name "backend"). Override per environment.
# NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 makes the entrypoint expose the container's
# DNS server(s) as ${NGINX_LOCAL_RESOLVERS} for the config template, so Nginx
# re-resolves the backend name at runtime instead of caching one IP forever.
ENV BACKEND_HOST=backend \
    BACKEND_PORT=3000 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
