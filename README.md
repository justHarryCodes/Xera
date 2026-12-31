# Xera (working name)

Marketplace for Nigeria connecting clients and contractors with skilled artisans and building-material vendors.
Design notes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

**Stack:** Next.js 16 (App Router, Cache Components) · PostgreSQL + PostGIS · Prisma 7 · Redis · Resend · Cloudflare R2

## Getting started

Requires Node 22+ and Docker (or your own Postgres-with-PostGIS and Redis).

```bash
npm install
cp .env.example .env          # set OTP_SECRET (openssl rand -base64 32)
npm run db:up                 # Postgres+PostGIS and Redis via docker compose
npm run db:migrate            # apply migrations
npm run db:seed               # states, LGAs, trades, material categories
npm run dev
```

A production-mode preview is in `.claude/launch.json` as `web-prod` (`next build && next start -p 3001`).

Open http://localhost:3000/login and create an account. With `RESEND_API_KEY` empty, the sign-up code is **printed in the dev server's terminal** instead of emailed.

Google sign-in needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (an OAuth client of type "Web application" with the redirect URI `http://localhost:3000/api/auth/google/callback`). Without them the button explains it isn't available.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Unit tests (account and code rules, onboarding validation, search) |
| `npm run typecheck` / `lint` | TypeScript / ESLint |
| `npm run db:migrate` | Create/apply migrations in development |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:seed` | Seed lookup data (safe to re-run) |
| `npm run db:studio` | Browse the database |

## Layout

```
prisma/              schema, migrations, seed
src/proxy.ts         redirects signed-out users away from /dashboard and /onboarding
src/app/
  login/             email → 6-digit code screen
  onboarding/        role picker + role-specific profile form (server action)
  dashboard/
  artisans/          public near-me artisan search (artisans whose travel radius covers you)
  artisans/[id]/     artisan profile; phone shown to signed-in users only
  contractors/       contractor search: those who cover your state, or have an office within 50 km
  contractors/[id]/  company profile
  search/            public near-me materials search
  products/[id]/     product page: every store carrying it, nearest first
  vendor/products/   vendor's product list, add/edit (per-store stock & price), photo upload
  api/auth/          signup, login, password reset, Google
  api/auth/logout/
  api/uploads/presign/   presigned R2 uploads
src/server/
  auth/account-service.ts  account rules (framework-free, unit-tested)
  auth/otp-service.ts    email code rules (framework-free, unit-tested)
  auth/session.ts        Redis-backed sessions (httpOnly cookie)
  auth/dal.ts            getCurrentUser / requireUser / requireRole
  db/geo.ts              raw PostGIS writes (Prisma can't handle geography)
  search/products.ts     near-me product search (PostGIS + trigram text match, cached 60s)
  search/artisans.ts     near-me artisan search (distance rounded to whole km for privacy)
  search/contractors.ts  contractor search by state covered
src/components/location-picker.tsx   "use my location" / State → LGA, remembered across searches
  email/ storage/ lookups.ts redis.ts env.ts
src/lib/validation/  zod schemas shared by client and server
```

## Notes

- **Next.js 16:** middleware is now `src/proxy.ts`. With Cache Components, any component that reads the session must render inside `<Suspense>`. See the pages under `src/app/` for the pattern.
- **Prisma 7:** the database URL lives in `prisma.config.ts`; the client is generated into `src/generated/prisma` (git-ignored, rebuilt on `npm install`).
- **Location columns** are `Unsupported("geography(Point, 4326)")` in Prisma: read and write them through `src/server/db/geo.ts`.
- Only Lagos and FCT LGAs are seeded so far; the other states still need their LGAs.
- Search results are cached in Redis for 60 seconds. Saving a product, onboarding an artisan or contractor, or changing availability bumps a cache "generation", so those changes show up immediately.
- Photo uploads need the R2 settings in `.env`; without them, products save fine without photos.
