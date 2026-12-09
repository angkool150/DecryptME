# DecryptMe

A multi-role Capture-the-Flag (CTF) cybersecurity training platform built with **Next.js 16** (App Router), **React 19**, **Tailwind CSS v4**, and **PostgreSQL via Supabase** (Auth, Storage, and Row Level Security).

- **Live Production URL:** https://decrypt-me-inky.vercel.app

## Screenshots

| Sign in | Dashboard |
| --- | --- |
| ![Sign in](docs/screenshots/login.jpg) | ![Dashboard](docs/screenshots/dashboard.jpg) |

| Challenges | Leaderboard |
| --- | --- |
| ![Challenges](docs/screenshots/challenges.jpg) | ![Leaderboard](docs/screenshots/leaderboard.jpg) |

| Report a problem | Admin console |
| --- | --- |
| ![Report a problem](docs/screenshots/report-problem.jpg) | ![Admin console](docs/screenshots/admin-console.jpg) |

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS v4
- **Backend API:** Express 5 mounted via Next.js Route Handlers (`app/api/[...path]/route.js`), Node.js `pg` connection pool
- **Database & Auth:** Supabase PostgreSQL 15+ (13 tables, 2 M:N junction tables, 3 SQL views, PL/pgSQL triggers & stored functions, 52 RLS policies), Supabase Auth JWTs (email/username sign-in, Google OAuth, email verification, password recovery), and private Supabase Storage signed URLs
- **Deployment:** Vercel + GitHub CI/CD

## Requirements

- Node.js 20.9 or newer
- A PostgreSQL/Supabase database with the DecryptMe tables already created (see the database notes below)
- A Supabase project for browser auth (Google sign-in, email verification, password reset) and private file storage

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables. Copy `.env.example` to `.env.local` and fill in the required values:

   ```bash
   cp .env.example .env.local
   ```

   Next.js automatically loads `.env.local` from the project root. `server/db.js` also loads `server/.env` for the standalone API server (`npm run server`); both files are gitignored. Use one local config location and never commit real values.

3. Start the development server:

   ```bash
   npm run dev
   ```

   Open http://localhost:3000.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js in development mode |
| `npm run build` | Create a production build |
| `npm start` | Start the production server |
| `npm run lint` | Run Oxlint |
| `npm run server` | Run the optional standalone Express API on port 3001 (not used by Vercel) |

## Structure

- `app/` - Next.js App Router pages, layouts, and route handlers.
  - `app/(app)/` - dashboard, challenges, leaderboard, profile, and admin console.
  - `app/login/` - sign-in page.
  - `app/api/[...path]/` - catch-all route handler that mounts the Express API in `server/app.js`.
- `src/views/` - page components (Dashboard, Challenges, Leaderboard, Profile, admin console).
- `src/components/` - shared UI, navigation bridge, and presence heartbeat.
- `src/lib/api.js` - client fetch helper (JWT from `localStorage`).
- `server/` - Express application, middleware, routes, and PostgreSQL pool.
- `public/` - static assets, including legacy challenge images under `public/assets/`.

## Authentication

Authentication uses **Supabase Auth JWTs** end-to-end. Logging in through `POST /api/auth/login` (with username or email + password) or via Google OAuth / email confirmation (`/auth/callback` → `POST /api/auth/sync`) obtains a signed Supabase JWT access token + refresh token. The browser stores the JWT in `localStorage` (`auth_token`), sends `Authorization: Bearer <jwt>` on API requests, and automatically refreshes tokens via the Supabase browser client (`NEXT_PUBLIC_SUPABASE_*`). Protected Express routes verify the JWT against Supabase Auth (`supabase.auth.getUser(token)`), resolve the linked `public.users` row (`auth_user_id = auth.uid()`) for multi-role RBAC (`admin` vs `user`), and sign out the token on logout.

## Deploying to Vercel

1. Push this repository to GitHub. Make sure all source files are committed and that no `.env` file is included.
2. In Vercel, choose **Add New... > Project** and import the repository. Vercel detects Next.js automatically:
   - Framework: Next.js
   - Build command: `npm run build`
   - Output directory: leave the default (`.next`)
   - No `vercel.json` is needed. App Router handles clean URLs and page refreshes automatically.
3. In **Project Settings > Environment Variables**, add the variables listed in `.env.example`. At minimum:

   | Variable | Scope | Notes |
   | --- | --- | --- |
   | `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) | Server | Use the Supabase **transaction pooler** connection string for serverless. |
   | `SUPABASE_URL` | Server | Project URL. |
   | `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) | Server | Secret key, never prefixed with `NEXT_PUBLIC_`. |
   | `SUPABASE_BUCKET` | Server | Defaults to `Files`. |
   | `NEXT_PUBLIC_SUPABASE_URL` | Browser | Also set at build time (Vercel applies variables to builds). |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser | Publishable/anon key; safe to expose. |

   Optional: `DB_SSL`, `DB_POOL_MAX`, `SUPABASE_SIGNED_URL_TTL`, `AUTH_RATE_WINDOW_MS`, `AUTH_RATE_MAX`, `FLAG_RATE_MAX` (default `5`), `FLAG_RATE_WINDOW_MS` (default `60000`).

4. In Supabase, allow your production domain and callback URLs:
   - Site URL: `https://<your-domain>`
   - Redirect URLs: `https://<your-domain>/auth/callback` and `https://<your-domain>/reset-password`
   - Ensure the private storage bucket referenced by `SUPABASE_BUCKET` exists.
5. Deploy. Check `/api/health` on the deployed domain: it returns `{"status":"ok","db":"connected"}` when the database connection works.

`NEXT_PUBLIC_*` values are inlined at build time, so set them before building/deploying and redeploy after changing them. Non-public secrets are read at runtime by the Node.js route handlers.

## Database Schema & ERD Summary

The complete PostgreSQL DDL, triggers, views, and Row Level Security policies live in [`supabase/schema.sql`](supabase/schema.sql) (standalone RLS migration in [`supabase/rls_policies.sql`](supabase/rls_policies.sql), and dbdiagram.io Crow's Foot source in [`supabase/schema.dbml`](supabase/schema.dbml)).

- **13 Normalized Tables:** `users`, `categories`, `challenges`, `challenge_steps`, `solves`, `flag_attempts`, `achievements`, `user_achievements`, `point_transactions`, `announcements`, `reports`, `user_presence`, `audit_logs`
- **2 Many-to-Many (M:N) Junction Tables:**
  - `solves` (`users` $\leftrightarrow$ `challenges`, unique per `(user_id, challenge_id)`)
  - `user_achievements` (`users` $\leftrightarrow$ `achievements`, composite PK `(user_id, achievement_id)`)
- **SQL Views & Functions:** `v_leaderboard`, `v_recent_activity`, `v_user_profile_stats`, `award_challenge_points()`, `sync_user_bio_on_role()`, `set_updated_at()`, `link_auth_user_to_public_user()`
- **Row Level Security (RLS):** Enabled across all 13 tables with 52 explicit `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies enforcing owner (`auth.uid()` $\rightarrow$ `current_app_user_id()`) and `is_admin()` access.

```mermaid
erDiagram
    users ||--o{ solves : "solves (M:N)"
    challenges ||--o{ solves : "solved_by (M:N)"
    users ||--o{ user_achievements : "unlocks (M:N)"
    achievements ||--o{ user_achievements : "awarded_to (M:N)"
    categories ||--o{ challenges : "classifies"
    challenges ||--o{ challenge_steps : "contains"
    users ||--o{ flag_attempts : "submits"
    challenges ||--o{ flag_attempts : "receives"
    users ||--o{ point_transactions : "earns"
    solves |o--o| point_transactions : "records"
    users ||--o{ announcements : "authors"
    users ||--o{ reports : "submits_or_resolves"
    users ||--o| user_presence : "heartbeat (1:1)"
    users ||--o{ audit_logs : "performs"
```

*(Note: `database/reports.sql` is an incremental PostgreSQL migration already consolidated into `supabase/schema.sql`. The seeded legacy challenge images are available under `public/assets/`.)*

## Limitations to be aware of

- The auth and flag-submission rate limiters use in-memory maps, so limits are per serverless instance rather than shared across all users.
- Flag submissions are limited to 5 attempts per user, then a 60 second cooldown (admins included). The challenge modal shows a live countdown while the cooldown is active.
- Presence and the signed-URL cache are also per-instance; this does not affect correctness.
- CORS currently allows any origin. The API authenticates with a bearer token rather than cookies, but you can restrict it in `server/app.js` if you need a strict origin allowlist.
