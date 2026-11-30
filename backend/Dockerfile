# =============================================================================
# SUTech Course Notice Board - backend API image
#
#   docker build -t sutech-notice-board-backend ./backend
#
# - Node.js 20 on Alpine
# - Reproducible install from package-lock.json (npm ci), production deps only
# - Runs as the unprivileged "node" user
# - Configuration comes ONLY from environment variables (see .env.example);
#   no secrets are baked into the image
# =============================================================================
FROM node:20-alpine

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

WORKDIR /app

# Install dependencies first so this layer is cached until the lockfile changes.
COPY package.json package-lock.json ./
# (a throw-away npm cache directory keeps the image small without `cache clean --force`)
RUN npm ci --omit=dev --no-audit --no-fund --cache /tmp/npm-cache \
 && rm -rf /tmp/npm-cache

# Application source (owned by root, read-only for the runtime user).
COPY src ./src

USER node

EXPOSE 3000

# Healthy = API is up AND can reach PostgreSQL (GET /api/health/db).
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health/db').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# src/server.js handles SIGTERM: stops accepting connections, drains, closes the DB pool.
STOPSIGNAL SIGTERM

CMD ["node", "src/server.js"]
