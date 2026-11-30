# SUTech Course Notice Board — Backend API

REST API for the **SUTech Course Notice Board** (CET322 – Introduction to Cloud Computing).
Node.js 20 + Express 5 + PostgreSQL, JWT authentication with bcrypt password hashing.

The backend is **stateless** and is configured **only through environment variables**, so the
same code runs unchanged on a VM, in Docker, in Kubernetes and in the hybrid deployment.

---

## 1. Project layout

```
backend/
├── package.json
├── .env.example                 # every variable, documented (copy to .env)
├── src/
│   ├── server.js                # entry point: wait for DB → init schema → listen → graceful shutdown
│   ├── app.js                   # Express app: security headers, JSON, routes, error handling
│   ├── config.js                # reads + validates environment variables (fails fast)
│   ├── db/
│   │   ├── schema.sql           # tables + indexes (idempotent)
│   │   ├── pool.js              # pg connection pool + startup retry
│   │   └── init.js              # replica-safe schema creation and demo seeding
│   ├── middleware/
│   │   ├── auth.js              # JWT verification → req.user
│   │   ├── requireRole.js       # role guard (instructor / student)
│   │   └── errorHandler.js      # 404 + uniform JSON errors
│   ├── routes/                  # URL → controller mapping
│   ├── controllers/             # HTTP request/response logic
│   ├── services/                # SQL (parameterised queries only)
│   ├── validators/              # input validation
│   └── utils/httpError.js
└── test/                        # unit tests (node:test, no DB required)
```

## 2. Local development (development-only setup)

### Prerequisites
- Node.js 20 LTS or newer
- A PostgreSQL 14+ server. The quickest option is a throw-away container:

```bash
docker run --name sutech-dev-db -d -p 5432:5432 \
  -e POSTGRES_DB=sutech_notice_board \
  -e POSTGRES_USER=sutech_app \
  -e POSTGRES_PASSWORD=dev_db_password_only \
  postgres:16-alpine
```

### Configure and run

```bash
cd backend
cp .env.example .env       # then edit .env as shown below
npm install
npm run dev                # or: npm start
```

Minimum values to set in `backend/.env` for local development:

```dotenv
DB_PASSWORD=dev_db_password_only
JWT_SECRET=<paste output of: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))">
SEED_DEMO_DATA=true
SEED_INSTRUCTOR_PASSWORD=DevInstructor#2026
SEED_STUDENT_PASSWORD=DevStudent#2026
```

### Demo login credentials (LOCAL DEVELOPMENT ONLY)

| Role       | Email                         | Password             |
|------------|-------------------------------|----------------------|
| Instructor | `demo.instructor@example.com` | `DevInstructor#2026` |
| Student    | `demo.student@example.com`    | `DevStudent#2026`    |

> ⚠️ These credentials exist only because you put them in your local, git-ignored `.env`.
> They are **not** stored anywhere in the code. For any shared or deployed environment use
> different, strong passwords supplied through Docker/Kubernetes secrets, or set
> `SEED_DEMO_DATA=false`.
>
> Seeding uses `INSERT … ON CONFLICT DO NOTHING`: changing a seed password later does **not**
> change an account that already exists.

### Tests

```bash
npm test      # unit tests for validators and role guard (no database needed)
```

## 3. Configuration reference

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | `production` switches to combined access logs |
| `HOST` / `PORT` | `0.0.0.0` / `3000` | Listen address (use `127.0.0.1` on the VM behind Nginx) |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` | `localhost`, `5432`, `sutech_notice_board`, `sutech_app` | PostgreSQL location — the only thing that differs between deployment models |
| `DB_PASSWORD` | — (**required**) | PostgreSQL password |
| `DB_POOL_MAX` | `10` | Max connections **per replica** (4 replicas × 10 = 40 ≤ PostgreSQL default 100) |
| `DB_CONNECT_RETRIES` / `DB_CONNECT_RETRY_DELAY_MS` | `10` / `3000` | Startup wait for the database |
| `JWT_SECRET` | — (**required**, ≥ 32 chars) | Must be **identical on all replicas** |
| `JWT_EXPIRES_IN` | `8h` | Token lifetime |
| `BCRYPT_ROUNDS` | `10` | bcrypt cost factor (8–15) |
| `CORS_ORIGIN` | empty | Only needed if the frontend is served from a different origin |
| `TRUST_PROXY` | `1` | Reverse-proxy hops in front of the API |
| `SEED_DEMO_DATA` | `false` | Create demo accounts + sample announcements |
| `SEED_*_NAME/EMAIL/PASSWORD` | see `.env.example` | Demo account details (passwords required if seeding) |

The process **refuses to start** if `DB_PASSWORD` or `JWT_SECRET` is missing, if `JWT_SECRET` is
shorter than 32 characters or still a placeholder, or if seeding is enabled without passwords.

## 4. How it works

### Startup sequence (`src/server.js`)
1. **Validate configuration** — exit with a clear message if anything is wrong.
2. **Wait for PostgreSQL** — retry `SELECT 1` (the DB may start after the API: Compose,
   Kubernetes, or a remote VM in the hybrid model).
3. **Initialise the database** (`src/db/init.js`) — see below.
4. **Start listening.** Kubernetes readiness probes succeed only from this point.
5. On `SIGTERM`/`SIGINT` (e.g. `kubectl scale` down) stop accepting connections, finish
   in-flight requests, close the pool, exit.

### Replica-safe initialisation
When several replicas start simultaneously, each one:
1. Hashes the demo passwords (outside any lock).
2. Opens a transaction and calls `pg_advisory_xact_lock(3220001)`. PostgreSQL grants this lock to
   **one** replica at a time; the others block.
3. Runs `schema.sql` (`CREATE TABLE/INDEX IF NOT EXISTS`).
4. Seeds demo users with `INSERT … ON CONFLICT (email) DO NOTHING`.
5. Inserts sample announcements **only if the demo instructor was created in this same
   transaction** — so they are created exactly once and never re-appear after deletion.
6. `COMMIT` releases the lock (a crash/rollback releases it too).

### Stateless authentication
- `POST /api/auth/login` checks the bcrypt hash and returns a signed **HS256 JWT**
  (`sub` = user id, `role`, `name`, issuer, expiry).
- Every protected request sends `Authorization: Bearer <token>`; any replica can verify it with
  the shared `JWT_SECRET`. No sessions are stored in memory, so replicas can be added/removed
  freely and no sticky sessions are required.
- Unknown e-mail and wrong password return the same message and take the same time
  (comparison against a dummy hash) to avoid revealing which accounts exist.
- There is **no public registration endpoint**.

### Authorisation rules
| Action | Student | Instructor |
|---|---|---|
| List / read published announcements | ✅ | ✅ |
| See drafts | ❌ | own drafts only |
| Create | ❌ | ✅ |
| Edit / publish / unpublish / delete | ❌ | own announcements only |

Ownership is enforced in SQL (`WHERE id = $1 AND instructor_id = $2`). A non-owner receives
`403`, a non-existent id `404`. Students requesting a draft receive `404` (drafts are not
disclosed).

## 5. API reference

Base path: `/api`. All bodies are JSON. Errors always look like:

```json
{ "error": { "message": "Validation failed.", "details": { "title": "Title is required." } } }
```

### Health (public)
| Method | Path | Response |
|---|---|---|
| GET | `/api/health` | `200 { status, service, instance, uptimeSeconds }` — liveness, no DB access |
| GET | `/api/health/db` | `200 { status, database: "reachable", latencyMs, instance }` or `503` |

`instance` is the host/pod name — useful to show requests being balanced across replicas.

### Authentication
| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/api/auth/login` | — | `{ email, password }` | `200 { token, user }` · `400` · `401` |
| GET | `/api/auth/me` | Bearer | — | `200 { user }` · `401` |

`user` = `{ id, fullName, email, role }`.

### Announcements (all require `Authorization: Bearer <token>`)
| Method | Path | Role | Body / Query | Success |
|---|---|---|---|---|
| GET | `/api/announcements` | any | `?course=CET322&priority=urgent&scope=all\|mine&limit=50&offset=0` | `200 { announcements, pagination }` |
| GET | `/api/announcements/:id` | any | — | `200 { announcement }` |
| POST | `/api/announcements` | instructor | `{ title, description, courseCode, courseName, priority?, publish? }` | `201 { announcement }` |
| PUT | `/api/announcements/:id` | owner | `{ title, description, courseCode, courseName, priority? }` | `200 { announcement }` |
| PATCH | `/api/announcements/:id/publish` | owner | `{ published: true \| false }` | `200 { announcement }` |
| DELETE | `/api/announcements/:id` | owner | — | `204` |

`scope=mine` (instructors) returns only the caller's announcements, including drafts.
For students `scope` is ignored — they always get published announcements only.

Announcement object:

```json
{
  "id": 1,
  "title": "Welcome to CET322 - Introduction to Cloud Computing",
  "description": "…",
  "courseCode": "CET322",
  "courseName": "Introduction to Cloud Computing",
  "priority": "important",
  "isPublished": true,
  "publishedAt": "2026-…Z",
  "instructorId": 1,
  "instructorName": "Demo Instructor",
  "createdAt": "2026-…Z",
  "updatedAt": "2026-…Z"
}
```

Validation limits: title 3–200 chars, description 1–5000, course code 2–20 (letters, digits,
spaces, hyphens; stored upper-case), course name 2–150, priority `normal | important | urgent`
(default `normal`).

### Quick manual test (after `npm run dev` with seeding enabled)

```bash
curl http://localhost:3000/api/health/db

TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo.instructor@example.com","password":"DevInstructor#2026"}' | jq -r .token)

curl -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/announcements?scope=mine"
```
