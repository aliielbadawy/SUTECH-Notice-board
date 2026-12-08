# SUTech Course Notice Board — Frontend

React 19 + Vite web client for the **SUTech Course Notice Board** (CET322 – Introduction to
Cloud Computing). It talks only to the existing REST API under the relative path **`/api`**.

---

## 1. Official logo

The app loads the official university logo from:

```
frontend/public/assets/sutech-logo.png      →  served at  /assets/sutech-logo.png
```

The file is **not included** in the repository yet. Until it is added, a text wordmark
**"SUTech"** with a gold rule is shown instead — no logo artwork is generated. To install the
official logo, copy the PNG to the path above (a transparent background and a height of at
least 112 px are recommended) and rebuild. No code changes are needed.

The browser-tab icon (`public/favicon.svg`) is a generic notice-bell icon, **not** the university
logo.

## 2. Project structure

```
frontend/
├── index.html                  # page title: "SUTech Course Notice Board"
├── vite.config.js              # dev/preview proxy: /api → API_PROXY_TARGET
├── public/
│   ├── favicon.svg
│   └── assets/                 # ← place sutech-logo.png here
└── src/
    ├── main.jsx                # router + providers + fonts + styles
    ├── App.jsx                 # route table
    ├── api/
    │   ├── client.js           # fetch wrapper, ApiError, 401 handling
    │   ├── tokenStorage.js     # JWT persistence
    │   ├── auth.api.js         # /auth/login, /auth/me
    │   └── announcements.api.js# /announcements CRUD + publish
    ├── context/
    │   ├── AuthContext.jsx     # session restore, login/logout, expiry handling
    │   └── ToastContext.jsx    # success / error notifications
    ├── hooks/                  # useAnnouncements, useAnnouncementActions, useDocumentTitle, useMediaQuery
    ├── layouts/                # AppLayout (shell), Sidebar
    ├── components/
    │   ├── brand/Logo.jsx      # official logo slot with text fallback
    │   ├── routing/RouteGuards.jsx
    │   ├── announcements/AnnouncementCard.jsx
    │   └── ui/                 # Button, Badges, States, ConfirmDialog, FormControls, StatCard
    ├── pages/                  # Login, NoticeBoard, InstructorDashboard, AnnouncementDetail, AnnouncementForm, NotFound
    ├── utils/                  # constants, validation, formatting, roles, jwt, announcement helpers
    └── styles/                 # tokens, base, layout, components, pages
```

## 3. Routes

| Path | Access | Page |
|---|---|---|
| `/login` | public | Sign in (signed-in users are redirected to their dashboard) |
| `/` | signed in | Redirects to the role's dashboard |
| `/student` | student | Dashboard: welcome, important & urgent, search / course / priority filters |
| `/announcements/:id` | signed in | Announcement details (owner also gets edit / publish / delete) |
| `/instructor` | instructor | Statistics + management table of own announcements |
| `/instructor/board` | instructor | Published notices exactly as students see them |
| `/instructor/announcements/new` | instructor | Create (save as draft / publish) |
| `/instructor/announcements/:id/edit` | instructor (owner) | Edit |

Route guards only improve the user experience — **authorisation is enforced by the backend** on
every request.

## 4. Backend integration

| UI action | API call |
|---|---|
| Sign in | `POST /api/auth/login` → stores `token`, shows `user` |
| Restore session on reload | `GET /api/auth/me` |
| Student dashboard | `GET /api/announcements?scope=all&limit=100&offset=…` (all pages) |
| Instructor dashboard | `GET /api/announcements?scope=mine&limit=100&offset=…` |
| Details | `GET /api/announcements/:id` |
| Create | `POST /api/announcements` `{ title, description, courseCode, courseName, priority, publish }` |
| Edit | `PUT /api/announcements/:id` `{ title, description, courseCode, courseName, priority }` |
| Publish / unpublish | `PATCH /api/announcements/:id/publish` `{ published }` |
| Delete | `DELETE /api/announcements/:id` |

- The backend has no free-text search and no draft/published filter, so the UI loads the
  visible announcements (paging with the backend maximum of 100) and searches/filters them
  in the browser.
- Backend validation errors (`error.details`) are shown next to the matching form fields.
  Client-side validation mirrors the backend limits.
- **Expired or invalid tokens:** any `401` on an authenticated request signs the user out and
  returns them to the login page with a "session expired" message. A timer also signs out at
  the token's `exp` time, and signing out in one tab signs out all tabs.
- The JWT is kept in `localStorage`. It is decoded only to read its expiry; it is never
  trusted for authorisation (the backend verifies it on every request).

## 5. Local development

Requires Node.js 20+ and the backend running on `http://localhost:3000`
(see `backend/README.md`).

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173  (proxies /api → http://localhost:3000)
```

Use a different backend address with the development-only variable `API_PROXY_TARGET`:

```bash
API_PROXY_TARGET=http://127.0.0.1:4000 npm run dev
```

Demo accounts for local development are documented in `backend/README.md`. They are not shown
in the UI.

### Production build

```bash
npm run build        # outputs static files to frontend/dist
npm run preview      # serves dist on http://localhost:4173 with the same /api proxy
```

In every deployment model, `dist/` is served by **Nginx**, which also proxies `/api` to the
backend. The same build therefore works on the VM, in Docker, in Kubernetes and in the hybrid
deployment without changes.

## 6. Design system

- **Colours:** deep navy primary (`--navy-900 #0a1d38`), white and warm neutral surfaces
  (`--bg #f6f5f1`), muted gold accent (`--gold-500 #b8975a`). Priorities: urgent (red),
  important (amber), normal (slate).
- **Typography:** Source Serif 4 (headings) + Inter (UI text), self-hosted through
  `@fontsource` packages (no external font CDN).
- **Responsive:** fixed sidebar ≥ 1024 px, top bar + slide-in drawer below that; tables become
  stacked cards below 860 px.
- **Accessibility:** skip link, visible focus rings, labelled controls, `aria-invalid` /
  `aria-describedby` on fields, live regions for results and toasts, native `<dialog>` for
  confirmations, `prefers-reduced-motion` support.
