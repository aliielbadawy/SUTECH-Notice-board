# Deployment Model 2 — Docker (Docker Compose)

**SUTech Course Notice Board · CET322 Introduction to Cloud Computing**

This guide deploys the application as **three separate containers** — web frontend, REST API
and PostgreSQL database — orchestrated with Docker Compose. The application code is the same
code used in every other deployment model; only environment variables differ.

---

## 1. Architecture

```
                         Host computer
 ┌──────────────────────────────────────────────────────────────────────────┐
 │  Browser ── http://localhost:${FRONTEND_PORT} ─┐                         │
 │                                                │ published port          │
 │   ┌─────────────────── frontend-net ───────────┼───────────────┐         │
 │   │                                            ▼               │         │
 │   │   ┌──────────────────────────────┐   ┌─────────────────────┴──────┐  │
 │   │   │ frontend  (Nginx, non-root)  │   │ backend (Node.js 20, user  │  │
 │   │   │ :8080                        │   │ "node") :3000              │  │
 │   │   │  /            → React build  │──▶│  /api/*  REST API          │  │
 │   │   │  /api/*       → backend:3000 │   │  JWT auth, validation      │  │
 │   │   │  /healthz     → 200 ok       │   └─────────────┬──────────────┘  │
 │   │   └──────────────────────────────┘                 │                 │
 │   └────────────────────────────────────────────────────┼─────────────────┘
 │                                                        │ backend-net     │
 │                                                        ▼ (internal)      │
 │                                     ┌──────────────────────────────────┐ │
 │                                     │ db  (PostgreSQL 16)  :5432       │ │
 │                                     │ volume: db-data → /var/lib/...   │ │
 │                                     └──────────────────────────────────┘ │
 └──────────────────────────────────────────────────────────────────────────┘
```

| Service | Image | Exposed to host | Networks | Health check |
|---|---|---|---|---|
| `frontend` | `sutech-notice-board-frontend` (multi-stage: Node 20 build → `nginxinc/nginx-unprivileged:1.27-alpine`) | **Yes** — `${FRONTEND_PORT}` → 8080 | frontend-net | `GET /healthz` |
| `backend` | `sutech-notice-board-backend` (`node:20-alpine`, production deps only) | No | frontend-net, backend-net | `GET /api/health/db` (API up **and** DB reachable) |
| `db` | `postgres:16-alpine` | No | backend-net (`internal: true`) | `pg_isready` |

Key design points:

- **Only the frontend is published.** The browser calls relative `/api/...` URLs; Nginx forwards
  them to `http://backend:3000`. The API and the database are not reachable from outside Docker.
- **`backend-net` is internal**: the database has no route to or from the outside world.
- **Startup order** is enforced with health-based dependencies:
  `db` healthy → `backend` starts and becomes healthy → `frontend` starts.
  The backend also retries the database connection itself, so it tolerates restarts in any order.
- **Restart policy** `unless-stopped` for all services.
- **Non-root containers:** the backend runs as `node`; Nginx runs as the unprivileged `nginx`
  user on port 8080.
- **No secrets in images or in Git.** All credentials come from the git-ignored `.env` file.
- **Nginx re-resolves the backend name** at request time (Docker DNS), so restarting or
  recreating the backend container does not break the proxy.

## 2. Files

| File | Purpose |
|---|---|
| `docker-compose.yml` | The three services, named volume, networks, health checks |
| `docker-compose.db-port.yml` | *Optional*, local debugging only: publishes PostgreSQL on `127.0.0.1` |
| `.env.example` | Documented template for all variables (copy to `.env`) |
| `backend/Dockerfile`, `backend/.dockerignore` | API image |
| `frontend/Dockerfile`, `frontend/.dockerignore` | Multi-stage web image |
| `frontend/nginx/default.conf.template` | Nginx site: SPA, `/api` proxy, caching, `/healthz` |
| `frontend/nginx/security-headers.conf` | Shared security headers |

## 3. Prerequisites

- Docker Engine with the Compose plugin (Docker Desktop on Windows/macOS). Check with:
  ```bash
  docker version
  docker compose version
  ```
- A free host port for the website (default `8080`, configurable via `FRONTEND_PORT`).

## 4. Configuration (`.env`)

```bash
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

| Variable | Required | Default | Description |
|---|---|---|---|
| `FRONTEND_PORT` | no | `8080` | Host port for the website |
| `POSTGRES_DB` | no | `sutech_notice_board` | Database name |
| `POSTGRES_USER` | no | `sutech_app` | Database user |
| `POSTGRES_PASSWORD` | **yes** | — | Database password (applied only when the volume is first created) |
| `JWT_SECRET` | **yes** | — | ≥ 32 random characters used to sign login tokens |
| `JWT_EXPIRES_IN` | no | `8h` | Login token lifetime |
| `SEED_DEMO_DATA` | no | `false` | `true` creates demo accounts + 2 sample announcements on first start |
| `SEED_INSTRUCTOR_EMAIL` / `SEED_STUDENT_EMAIL` | no | `demo.*@example.com` | Demo account e-mails |
| `SEED_INSTRUCTOR_PASSWORD` / `SEED_STUDENT_PASSWORD` | if seeding | — | Demo passwords (min. 8 characters) |

Generate strong random values (no local Node.js needed):

```bash
docker run --rm node:20-alpine node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`docker compose` refuses to start if `POSTGRES_PASSWORD` or `JWT_SECRET` is missing, and the
backend refuses to start if `JWT_SECRET` is shorter than 32 characters.

> **Local demo only:** to log in with the development demo accounts described in
> `backend/README.md`, set `SEED_DEMO_DATA=true` and the two `SEED_*_PASSWORD` values in your
> own `.env`. Never use these values for a shared deployment.

## 5. Build and start

From the repository root:

```bash
docker compose up -d --build
```

Watch the services become healthy (usually 30–60 seconds on first start):

```bash
docker compose ps
```

Expected: `db`, `backend` and `frontend` all show `Up … (healthy)`.

## 6. Access the application

| What | URL |
|---|---|
| Website | `http://localhost:<FRONTEND_PORT>` (default `http://localhost:8080`) |
| Web-tier health | `http://localhost:<FRONTEND_PORT>/healthz` |
| API liveness | `http://localhost:<FRONTEND_PORT>/api/health` |
| API + database health | `http://localhost:<FRONTEND_PORT>/api/health/db` |

```bash
curl http://localhost:8080/api/health/db
# {"status":"ok","database":"reachable","latencyMs":1,"instance":"<container-id>"}
```

## 7. Logs and inspection

```bash
docker compose logs -f                 # all services, follow
docker compose logs -f backend         # one service
docker compose logs --tail 50 frontend # last 50 lines
docker compose ps                      # status + health
docker compose top                     # processes inside the containers
docker inspect --format '{{json .State.Health}}' sutech-notice-board-backend-1   # health-check history
```

Open a database shell (password is not needed inside the container):

```bash
docker compose exec db psql -U sutech_app -d sutech_notice_board
# \dt                       list tables
# SELECT COUNT(*) FROM announcements;
```

## 8. Stop and start

```bash
docker compose stop        # stop containers, keep them and the data
docker compose start       # start them again
docker compose restart     # restart all services
docker compose down        # remove containers and networks - the DATA VOLUME IS KEPT
```

> ⚠️ `docker compose down -v` **deletes the database volume and all announcements.** Only use
> it when you intentionally want a completely fresh database.

## 9. Persistent database storage

- PostgreSQL stores its files in the **named volume** `db-data`, which Docker creates as
  `sutech-notice-board_db-data` and mounts at `/var/lib/postgresql/data`.
- The volume lives outside the container lifecycle: `stop`, `restart`, `down`, image rebuilds
  and container re-creation **do not** remove it. Only `docker compose down -v` or
  `docker volume rm sutech-notice-board_db-data` do.
- On first start the backend creates the tables (idempotent, protected by a PostgreSQL advisory
  lock) and — if enabled — seeds the demo data **once**. Later starts reuse the existing data.
- `POSTGRES_PASSWORD` is only applied when the volume is first initialised. To change it later,
  change it inside PostgreSQL (`ALTER USER …`) and then in `.env`, or recreate the volume.

```bash
docker volume ls --filter name=sutech-notice-board
docker volume inspect sutech-notice-board_db-data
```

Backup and restore example:

```bash
docker compose exec -T db pg_dump -U sutech_app sutech_notice_board > backup.sql
docker compose exec -T db psql -U sutech_app -d sutech_notice_board < backup.sql
```

## 10. Rebuild after code changes

```bash
docker compose up -d --build            # rebuild changed images and recreate their containers
docker compose up -d --build backend    # only the API
docker compose up -d --build frontend   # only the web frontend
docker compose build --no-cache         # full rebuild ignoring the layer cache
```

Dependency layers are cached until `package-lock.json` changes, so code-only rebuilds are fast.
The database volume is not affected by rebuilds.

## 11. Optional: reach PostgreSQL from the host (debugging only)

```bash
docker compose -f docker-compose.yml -f docker-compose.db-port.yml up -d
# PostgreSQL is now on 127.0.0.1:5432 (this computer only)
```

## 12. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `required variable POSTGRES_PASSWORD is missing` | Create `.env` from `.env.example` and fill in the secrets |
| `Bind for 0.0.0.0:8080 failed: port is already allocated` | Another program uses the port → set `FRONTEND_PORT=8081` (or another free port) in `.env` |
| `backend` stays `unhealthy` | `docker compose logs backend` — usually a wrong DB password for an existing volume, or an invalid `JWT_SECRET` |
| Website shows "Unable to reach the server" / API returns 502 | Backend not running or unhealthy → check `docker compose ps` and backend logs |
| Login with demo accounts fails | `SEED_DEMO_DATA` was `false` on the first start, or the passwords changed after seeding (seeding never overwrites existing accounts) |
| Logo shows the "SUTech" text instead of the image | `frontend/public/assets/sutech-logo.png` has not been added yet → add it and `docker compose up -d --build frontend` |

## 13. Verification record

The results of the actual deployment test (date, commands and outcomes) are recorded in the
Phase 3 report. Screenshots for the course submission should be added by the team.
