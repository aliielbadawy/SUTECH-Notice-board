# SUTECH-Notice-board

**SUTech Course Notice Board** is a web app where instructors publish course announcements and students read them in one organised place.
It was built for **CET322 – Introduction to Cloud Computing** at the Faculty of Engineering Technology, SUTech.

The same application is deployed in two ways:

| # | Model | Where |
|---|-------|-------|
| 1 | Docker Compose (3 containers) | [`docker-compose.yml`](docker-compose.yml) · [guide](docs/02-docker-deployment.md) |
| 2 | Kubernetes on Minikube | [`k8s/`](k8s) · [guide](docs/03-kubernetes-deployment.md) |

---

## Features

- **Role-based access.** Accounts are either `instructor` or `student`, and public registration is turned off.
- **Instructors** create, edit, publish or unpublish, and delete their own announcements. Their dashboard shows totals, drafts and high-priority items.
- **Students** see only published announcements. They can search them and filter by course.
- **Priorities.** Each announcement is `normal`, `important` or `urgent`, and important and urgent ones stand out on the board.
- **Drafts.** An announcement stays private to its author until it is published.
- **Secure by default.** Passwords are hashed with bcrypt, logins use JWTs, Helmet sets security headers, all SQL queries are parameterised, and input is validated on both the client and the server.
- **Cloud-ready.** The backend is stateless, is configured only through environment variables, and has health and readiness probes. Schema setup and seeding are safe to run from several replicas at once.

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19, React Router 7, Vite 6, plain CSS (design tokens), served by **Nginx** |
| Backend | Node.js 20, **Express 5**, `pg`, `jsonwebtoken`, `bcryptjs`, Helmet, Morgan |
| Database | **PostgreSQL 16** |
| Ops | Docker, Docker Compose, Kubernetes (Minikube), Kustomize |

## Architecture

```
            Browser
               │  http://localhost:8080  (Docker)   /  NodePort 30080 (Kubernetes)
               ▼
   ┌─────────────────────────┐
   │  frontend  (Nginx)      │  serves the React build
   │  /api/*  ──────────────►│──┐
   └─────────────────────────┘  │   frontend-net
                                ▼
                  ┌─────────────────────────┐
                  │  backend  (Express API) │  stateless, JWT auth
                  └────────────┬────────────┘
                               │   backend-net (internal, no outside access)
                               ▼
                  ┌─────────────────────────┐
                  │  db  (PostgreSQL 16)    │  persistent volume
                  └─────────────────────────┘
```

Only the frontend is published to the host. The API can be reached only through Nginx's `/api` proxy, and the database is not reachable from outside its network.

## Project structure

```
.
├── backend/                 Express REST API
│   ├── src/
│   │   ├── server.js        entry point: wait for DB → init schema → listen → graceful shutdown
│   │   ├── app.js           middleware, routes, error handling
│   │   ├── config.js        reads + validates env vars (fails fast)
│   │   ├── db/              schema.sql, connection pool, replica-safe init & seeding
│   │   ├── middleware/      JWT auth, role guard, error handler
│   │   ├── routes/ controllers/ services/ validators/
│   └── test/                unit tests (node:test, no DB needed)
├── frontend/                React SPA
│   ├── src/
│   │   ├── pages/           Login, Notice board, Instructor dashboard, Announcement form/detail
│   │   ├── components/      UI kit, route guards, announcement card
│   │   ├── api/             fetch client + token storage
│   │   └── context/ hooks/ utils/ styles/
│   └── nginx/               Nginx config template (/api proxy, /healthz)
├── k8s/                     Kubernetes manifests (namespace, configmap, postgres, backend, frontend)
├── docs/                    deployment guides
├── docker-compose.yml
└── .env.example             every variable, documented
```

## Quick start (Docker)

**Prerequisites:** Docker Desktop, or Docker Engine with the Compose plugin.

```bash
git clone https://github.com/aliielbadawy/SUTECH-Notice-board.git
cd SUTECH-Notice-board
cp .env.example .env
```

Edit `.env` and set at least:

```dotenv
POSTGRES_PASSWORD=<strong random password>
JWT_SECRET=<32+ random characters>

# optional: create one instructor + one student with sample announcements
SEED_DEMO_DATA=true
SEED_INSTRUCTOR_NAME=Your Name
SEED_INSTRUCTOR_EMAIL=instructor@example.com
SEED_INSTRUCTOR_PASSWORD=<at least 8 characters>
SEED_STUDENT_NAME=Student Name
SEED_STUDENT_EMAIL=student@example.com
SEED_STUDENT_PASSWORD=<at least 8 characters>
```

> Tip: `openssl rand -hex 32` generates a good secret.

Start everything:

```bash
docker compose up -d --build
```

Then open **http://localhost:8080** and sign in with one of the seeded accounts.

Useful commands:

```bash
docker compose ps                 # status + health
docker compose logs -f backend    # follow API logs
docker compose down               # stop (data is kept)
docker compose down -v            # stop and DELETE the database volume
```

> The demo accounts are created only when their email does not already exist. If you change seed values after the first start, run `docker compose down -v` to re-seed from scratch.

## Kubernetes (Minikube)

```bash
minikube start --driver=docker
minikube image build -t sutech-notice-board-backend:1.0.0  -f Dockerfile "$PWD/backend"
minikube image build -t sutech-notice-board-frontend:1.0.0 -f Dockerfile "$PWD/frontend"

kubectl apply -f k8s/00-namespace.yaml
kubectl create secret generic sutech-secrets -n sutech \
  --from-literal=POSTGRES_PASSWORD='<strong-password>' \
  --from-literal=JWT_SECRET='<32+ random characters>' \
  --from-literal=SEED_INSTRUCTOR_PASSWORD='<demo-password>' \
  --from-literal=SEED_STUDENT_PASSWORD='<demo-password>'
kubectl apply -k k8s/

kubectl get pods -n sutech -w
minikube service sutech-frontend -n sutech --url
```

The backend and frontend run with **2 replicas** each, with startup, readiness and liveness probes and resource limits. To scale the API:

```bash
kubectl scale deployment sutech-backend -n sutech --replicas=4
```

See [`k8s/README.md`](k8s/README.md) and [`docs/03-kubernetes-deployment.md`](docs/03-kubernetes-deployment.md) for details.

## Local development (without Docker for the app)

```bash
# 1. a throw-away database
docker run --name sutech-dev-db -d -p 5432:5432 \
  -e POSTGRES_DB=sutech_notice_board \
  -e POSTGRES_USER=sutech_app \
  -e POSTGRES_PASSWORD=dev_db_password_only \
  postgres:16-alpine

# 2. backend  (http://localhost:3000)
cd backend && cp .env.example .env   # set DB_* and JWT_SECRET
npm install && npm run dev

# 3. frontend (Vite dev server, proxies /api to the backend)
cd ../frontend && npm install && npm run dev
```

Run the backend unit tests:

```bash
cd backend && npm test
```

## REST API

All endpoints are under `/api`. Authenticated routes need an `Authorization: Bearer <token>` header.

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/api/auth/login` | public | Email + password → JWT and user profile |
| `GET` | `/api/auth/me` | signed in | Current user |
| `GET` | `/api/announcements` | signed in | List announcements (students: published only; instructors: published + own drafts) |
| `GET` | `/api/announcements/:id` | signed in | One announcement |
| `POST` | `/api/announcements` | instructor | Create |
| `PUT` | `/api/announcements/:id` | instructor (owner) | Update |
| `PATCH` | `/api/announcements/:id/publish` | instructor (owner) | Publish / unpublish |
| `DELETE` | `/api/announcements/:id` | instructor (owner) | Delete |
| `GET` | `/api/health` | public | Liveness probe |
| `GET` | `/api/health/db` | public | Readiness probe (checks the database) |

## Data model

```
users                              announcements
─────────────────────────          ───────────────────────────────────────
id            PK                   id             PK
full_name                          title, description
email         UNIQUE               course_code, course_name
password_hash (bcrypt)             priority       normal | important | urgent
role          instructor|student   is_published, published_at
created_at                         instructor_id  FK → users.id
                                   created_at, updated_at
```

## Configuration

Every setting comes from environment variables. [`.env.example`](.env.example) documents them all. The main ones are:

| Variable | Purpose | Default |
|----------|---------|---------|
| `FRONTEND_PORT` | Host port for the website | `8080` |
| `POSTGRES_DB` / `POSTGRES_USER` | Database name / user | `sutech_notice_board` / `sutech_app` |
| `POSTGRES_PASSWORD` | Database password | **required** |
| `JWT_SECRET` | Signing key for login tokens | **required** |
| `JWT_EXPIRES_IN` | Token lifetime | `8h` |
| `SEED_DEMO_DATA` | Create demo accounts + sample announcements | `false` |
| `SEED_*_NAME` / `_EMAIL` / `_PASSWORD` | Demo account details (password ≥ 8 chars) | — |

## Security notes

- Never commit `.env` or a filled-in Kubernetes Secret. Both are git-ignored.
- Use long random values for `POSTGRES_PASSWORD` and `JWT_SECRET`.
- Seeded demo accounts are for demonstrations. Use your own strong passwords.

---

*CET322 Cloud Computing Project, Faculty of Engineering Technology, SUTech.*
