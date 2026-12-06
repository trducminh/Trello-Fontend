# TaskBoard Frontend

npm workspaces monorepo:

- `packages/ui` - design tokens (SCSS), shared contract types, API client (renew interceptor), auth store.
- `apps/web` - Next.js 14 App Router, port 3000.
- `apps/admin` - React + Vite admin, served under `/admin/`, port 5173.

## Run

```bash
npm install
API_ORIGIN=http://localhost:4000 npm run dev -w apps/web     # http://localhost:3000
API_ORIGIN=http://localhost:4000 npm run dev -w apps/admin   # http://localhost:5173/admin/
```

`/api/*` is proxied to `API_ORIGIN` (default `http://localhost:4000`).

## Checks

```bash
npm test            # vitest (packages/ui)
npm run typecheck
npm run lint
npm run build
```

## Docker

Build context must be the repo root (both apps import `packages/ui`):

```bash
docker build -f apps/web/Dockerfile -t taskboard-web .       # port 3000
docker build -f apps/admin/Dockerfile -t taskboard-admin .   # nginx, port 80, /admin/
```

The web build downloads Inter via `next/font/google`, so it needs network access.
