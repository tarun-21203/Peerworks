# PeerWork frontend

React 19 + TypeScript single-page app for PeerWork, built with Vite 8 and
Material UI 9. Full setup, including the backend and database, is in the
[project README](../README.md).

## Commands

Run these from this `frontend/` folder (Node.js 22 or newer):

| Command | What it does |
| ------- | ------------ |
| `npm ci` | Install the exact dependency versions from `package-lock.json` |
| `npm run dev` | Dev server at <http://localhost:5173>; `/api` is proxied to the backend on port 8080 |
| `npx tsc --noEmit` | Type check |
| `npm test` | Vitest component and service tests (jsdom) |
| `npm run lint` | oxlint (rules in `.oxlintrc.json`) |
| `npm run build` | Type check, then production build into `dist/` |
| `npm run preview` | Serve the production build locally |

## Configuration

The app calls the API at `/api/v1` on its own origin, which works with the
dev-server proxy locally and with Caddy in production. To call a backend
elsewhere, copy `.env.example` to `.env` and set `VITE_API_BASE_URL`.

## Structure

| Folder | Contents |
| ------ | -------- |
| `src/pages/` | One component per route (admin screens in `pages/admin/`) |
| `src/components/` | Shared UI: layout, sidebar, forms and dialogs |
| `src/services/` | One API client per feature; pages call these, never Axios directly |
| `src/lib/api.ts` | The shared Axios instance: base URL, JWT header, suspension interceptor |
| `src/auth/` | `AuthContext` and the route guards (`ProtectedRoute`, `AdminRoute`, `SuspendedSessionGuard`) |
| `src/types/` | TypeScript types for API data |
| `src/test/` | Test setup and helpers |

Tests sit next to the code they test as `*.test.tsx` / `*.test.ts`.
