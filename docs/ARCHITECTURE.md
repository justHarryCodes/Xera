# Artisan & Building Materials Marketplace — Architecture (v1)

Market: **Nigeria only**. Currency: NGN, stored as integer **kobo**.

## 1. Decisions so far

| Area | Decision |
|---|---|
| App | Next.js 16 (App Router, Cache Components), one full-stack app: UI, Route Handlers, Server Actions |
| Database | PostgreSQL + **PostGIS** (for "near me") via Prisma 7 (`@prisma/adapter-pg`) |
| Cache / ephemeral | Redis: email codes, pending sign-ups, rate limits, sessions, hot caches |
| Images | Cloudflare R2 (S3 API), browser uploads straight to R2 with presigned URLs |
| Email | Resend: sign-up and reset codes, notifications |
| Auth | **Email + password** (Argon2id), the email proven **once** at sign-up by a 6-digit code (60 s); or **Google** |
| Roles | **One role per user**: CLIENT, CONTRACTOR, ARTISAN or VENDOR. Chosen at onboarding and locked after that |
| Vendors | List **products** at one or more **stores** with a geo location, so users can search "cement near me" |

## 2. Auth: email + password, or Google

Three ways in. The code is only used to prove an email belongs to someone: once at sign-up, and again only if they forget their password.

```
Create account  POST /api/auth/signup { email, password }
                  • password rules: 8–128 chars, not a common password, not the email's name part
                  • Argon2id hash (19 MiB, 2 passes): done even when the email exists, so timing doesn't tell
                  • new email     → 6-digit code emailed; pending sign-up { email, hash } kept in Redis for 30 min
                                    under sha256(signupId); signupId goes back to this browser only
                  • existing email → same answer; the owner gets "you already have an account" (max 1/hour)
                POST /api/auth/signup/verify { email, code, signupId }
                  • code checked (HMAC, 5 tries, single use, 60 s) → user created with emailVerifiedAt = now
                  • a code without its own signupId does nothing, so nobody can start a sign-up for your
                    email with their password and wait for you to confirm it
Sign in         POST /api/auth/login { email, password }
                  • unknown email and wrong password give the same error, in the same time (dummy hash)
                  • 5 wrong passwords per email → 15 min lock; 30 attempts per IP per 15 min
Forgot password POST /api/auth/password/forgot { email }   same answer whether or not the account exists
                POST /api/auth/password/reset { email, code, password }  → every other session is signed out
Google          GET /api/auth/google → Google → GET /api/auth/google/callback
                  • authorization code + PKCE, state bound to an httpOnly cookie, nonce in the ID token
                  • ID token checked: signature (Google JWKS), issuer, audience, expiry, nonce, email_verified
                  • links to an existing account with the same (Google-verified) email, else creates one
```

The web routes reject cross-site POSTs (Origin check) and return no token: the session is only in the httpOnly cookie.
Codes never appear in a response, the page, a URL or browser storage; the email subject doesn't contain them (so they don't show on a lock screen). Without `RESEND_API_KEY`, development prints them to the server terminal; production refuses to start sending without it.

### Redis keys

| Key | Value | TTL | Purpose |
|---|---|---|---|
| `otp:{signup\|reset}:{email}` | hash `{ h, attempts }` | 60s | Live code (HMAC of purpose + email + code). A sign-up code can't reset a password |
| `otp:{signup\|reset}:cooldown:{email}` | `1` | 60s | Blocks "new code" until the old one expires |
| `otp:count:{email}` / `otp:ip:{ip}` | counter | 1h | Max **5 codes/hour** per email, **20/hour** per IP |
| `signup:{sha256(signupId)}` | `{ email, passwordHash }` | 30m | Sign-up waiting for its code |
| `login:fail:{email}` / `login:ip:{ip}` | counter | 15m | Sign-in lockout |
| `google:state:{sha256(state)}` | `{ verifier, nonce, next, app }` | 10m | One Google sign-in attempt |
| `google:handoff:{sha256(code)}` | `{ userId, challenge }` | 60s | Mobile: one-time code the app swaps for a token |
| `session:{sha256(token)}` | `{ userId, createdAt }` | 30d (sliding) | Session store |
| `user:sessions:{userId}` | set of session hashes | 30d | Sign out everywhere (password reset, suspension) |

### Sessions
- Token: 32 random bytes, base64url, in cookie `sid` (`HttpOnly; Secure; SameSite=Lax; Path=/`).
- Redis stores only the **hash** of the token, so a Redis dump cannot be replayed.
- `src/proxy.ts` (Next.js 16's name for middleware) only checks that the cookie exists and redirects to `/login` if it does not. The real check (`getSession()` reads Redis) runs in server layouts, Route Handlers and Server Actions.
- Role-based access: `requireRole("VENDOR")` helper used in vendor routes and actions.

## 3. Onboarding (one role per user)

```
/onboarding            → choose role (Client / Contractor / Artisan / Vendor)
/onboarding/details    → role-specific wizard:
   CLIENT      name, phone, state, LGA                         (~30s)
   CONTRACTOR  company name, CAC no. (optional), trades offered,
               service states, years of experience, logo
   ARTISAN     primary trade + other skills, years of experience,
               rate (daily / per job / negotiable), workshop or base location
               (pin on map), service radius km, portfolio photos
   VENDOR      business name, type (retailer/wholesaler/manufacturer),
               CAC no., first store (address + map pin), delivery options
```
- `User.role` is set in a transaction together with the role's profile row. After that it **never changes** (enforced in the service layer; an admin can reset it if needed).
- The user cannot use the app until onboarding is done (`role == null` → redirect).

## 4. Verification (trust badge)
Providers (contractor, artisan, vendor) can upload documents such as NIN slip, CAC certificate or a trade certificate. Files go to a **private** R2 bucket. An admin reviews them, then `verificationStatus = VERIFIED` and a badge is shown. Verified profiles rank higher in search.

## 5. "Near me" (PostGIS)

Locations are stored as `geography(Point, 4326)` on:
- `ArtisanProfile.location` (base or workshop) + `serviceRadiusKm`
- `ContractorProfile.location`
- `Store.location` (vendor shops/warehouses)

Example: in-stock products within 10 km, nearest first.
```sql
SELECT p.id, p.name, sp.price_kobo, s.name AS store,
       ST_Distance(s.location, ST_MakePoint($lng, $lat)::geography) AS meters
FROM store_products sp
JOIN products p ON p.id = sp.product_id
JOIN stores   s ON s.id = sp.store_id
WHERE sp.in_stock
  AND p.category_id = $categoryId
  AND ST_DWithin(s.location, ST_MakePoint($lng, $lat)::geography, 10000)
ORDER BY meters
LIMIT 20;
```
Artisans who **travel to the job**: `ST_DWithin(a.location, point, a.service_radius_km * 1000)`.

Prisma does not support PostGIS types natively. Location columns are declared `Unsupported(...)` and read or written with `$queryRaw` in one small `geo` repository module. GiST indexes are declared in the schema with `@@index([location], type: Gist)`.

User location comes from the browser's geolocation API, or as a fallback from the chosen **State/LGA** centroid (stored on `Lga`).

## 6. Products (vendors)
- `Product` belongs to a vendor: name, category, brand, **unit** (bag, piece, m², ton, length, litre…), base price, images.
- `StoreProduct` links a product to each store that carries it: `inStock`, optional `priceKobo` override (prices differ by branch).
- Categories are a controlled tree managed by an admin (Finishing → Tiles → Floor tiles), and so are Trades (Finishing → Tiling).

## 7. Images (Cloudflare R2)
1. Client asks `POST /api/uploads/presign { kind, contentType, size }`.
2. Server checks role, kind, MIME (`image/jpeg|png|webp`) and size (≤ 5 MB), then returns a presigned PUT URL with key `{kind}/{userId}/{cuid}.webp`.
3. Browser uploads directly to R2, then sends the **key** (not a URL) to save in the DB.
- Buckets: `public-media` (avatars, portfolio, products, served through a custom domain/CDN) and `private-docs` (verification documents, short-lived presigned GET for admins only).
- Images are resized client-side before upload (max 1600px) to save bandwidth on mobile data.

## 8. Redis caching (beyond auth)
| What | Key | TTL | Invalidation |
|---|---|---|---|
| States, LGAs, trades, categories | `lookup:*` | 24h | On admin edit |
| Public profile page data | `profile:{id}` | 10m | On profile update |
| Near-me search results | `search:{type}:{query}:{geohash6}:{page}` | 60s | TTL only |

## 8b. Bookings, reviews, messages, notifications

**Bookings** (`src/server/bookings.ts`, rules in `src/lib/bookings.ts`): a client or contractor requests a job from an artisan or contractor. Status runs REQUESTED → ACCEPTED / DECLINED / CANCELLED → COMPLETED. Each change is an `updateMany` guarded on the current status (no double-accepts) and posts a SYSTEM message into the pair's conversation. One open request per pair; 10 requests a day.

**Reviews** (`src/server/reviews.ts`): 1–5 stars, only from a COMPLETED booking (one per booking), or for vendors from someone the vendor has replied to in Messages (one per vendor, enforced by the partial index `reviews_contact_once`). The person reviewed can reply once. `users.ratingAvg` / `ratingCount` are recomputed on each review and drive card badges and the "Top rated" sort.

**Messages** (`src/server/messages.ts`): one conversation per pair (`userAId < userBId`), polled every 4 s while a thread is open. 30 messages a minute per sender.

**Jobs and quotes** (`src/server/jobs.ts`, `src/server/quotes.ts`, `src/server/job-reports.ts`, rules in `src/lib/jobs.ts`): customers and contractors post a job (trade, LGA, budget, start, materials, site visit, up to 6 photos under `job/<userId>/`). A post stays open 30 days; `expireJobs()` closes overdue posts lazily from the list and detail queries (at most every 5 minutes, through a Redis limit) and tells the poster. Posters can edit an open post, close it, or repost a closed one as a new post. Artisans and contractors with a bookable profile send one quote per job (price, start date, note; 30 a day) and can update or withdraw it. A quote goes SENT → VIEWED (the poster opened the job) → SHORTLISTED → ACCEPTED or DECLINED. Accepting is one transaction: the job becomes HIRED, an ACCEPTED booking is created at the quoted price, and the other open quotes are declined. Visitors see jobs but never the poster; members also see the poster's real counts (member since, email verified, jobs posted, hires). Members save jobs (`saved_jobs`) and searches (`job_alerts`, up to 10); a new post alerts matching pros plus anyone whose saved search matches, once each. Reports (`job_reports`, one per member per job) go to admins at `/admin/reports`; taking a post down sets it REMOVED, declines open quotes and tells the poster.

**Notifications** (`src/server/notifications.ts`): `notifyUser()` writes the in-app row (the header bell, `/notifications`) and emails through Resend if the user's `notification_settings` allow. It never throws. Rows with a `dedupeKey` refresh in place (one "new messages" row per conversation, one alert per job or product). The bell leaves out MESSAGE rows because the inbox icon has its own badge.

| Event | Who | Kind | Email default |
|---|---|---|---|
| Message | recipient | MESSAGE | on, at most once per conversation per 15 min |
| Booking request / status change | other side | BOOKING | on |
| Review, reply | subject / author | REVIEW | on |
| Job post matching trade + area | artisans (trade or skill, within service radius; whole state if no location) and contractors (trade, service state) | OPPORTUNITY | on |
| Watched product gets cheaper | watchers who saw a higher price | PRICE_DROP | off |
| Similar product (same category + unit, other vendor) ≥5% cheaper within 25 km of the watcher's LGA | watchers | CHEAPER_NEARBY | off |

Watches (`product_watches`) come from "Watch price" (SAVED) and from simply viewing a product while signed in (VIEWED), storing the lowest price seen. Job and price fan-outs run in `after()` so the poster's or vendor's page isn't held up. `after()` is best-effort; move these to a queue if alert volume grows.

## 8c. Web security rules

- **Headers** (`next.config.ts`, every page): a Content Security Policy (no framing, no plugins, forms post only to us and Google, images only from us, R2 and the sample-photo host), `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy, a permissions policy (location only), and HSTS in production. Pages are prerendered, so scripts use the "without nonces" policy from the Next.js CSP guide; nothing renders raw HTML.
- **Member text never becomes a link.** It is always rendered as plain text (no autolinking, no `dangerouslySetInnerHTML`); phones are told not to auto-link numbers, emails or addresses; and `unlink()` (`src/lib/unlink.ts`) puts invisible breaks inside addresses in member text that goes into emails, so mail apps can't link them.
- **No text from the address.** After a form action fails, the message travels in a 30-second server-set cookie (`setFlashError` / `flashError` in `src/server/http.ts`); the address only carries `?error=1`. The sign-in return path goes through `safeNext()` (`src/lib/safe-next.ts`) on both client and server.
- **CSRF**: the session cookie is `SameSite=Lax`; `/api/v1` also refuses cookie-signed writes from another origin and bodies that aren't `application/json`. The app uses Bearer tokens.
- **Races**: every status change (quotes, job close/edit, hiring) is an `updateMany` guarded on the status it was read in; hiring runs in one transaction and rolls back if the quote changed.
- **Rate limits**: client IP comes from `x-forwarded-for` unless `TRUST_CLOUDFLARE=1` (only behind Cloudflare, else anyone could fake `cf-connecting-ip`). Uploads: 60 an hour per member.
- **Suspended accounts**: their sessions stop working, and their open job posts disappear from lists and pages and can't be quoted.

## 9. Project structure
```
src/
  app/
    (marketing)/            landing, about
    login/                  sign in, create account, forgot password, Google
    onboarding/             role picker + wizards
    (app)/dashboard/        role-aware dashboard
    (app)/vendor/products/  vendor product management
    artisans/[id]/  vendors/[id]/  contractors/[id]/   public profiles
    search/                 near-me search
    api/auth/signup[/verify], login, password/forgot|reset, google[/callback], logout
    api/uploads/presign/route.ts
  server/
    auth/        account-service.ts, otp-service.ts, password.ts, google.ts, session.ts, dal.ts
    db/          prisma.ts, geo.ts (raw PostGIS queries)
    redis.ts     ioredis client
    email/       send-otp.ts (Resend; prints codes to the terminal in dev when no API key)
    storage/     r2.ts
    services/    onboarding.ts, products.ts, search.ts
  lib/validation/   zod schemas shared by client & server
prisma/schema.prisma
```

## 10. Environment variables
```
DATABASE_URL, REDIS_URL
OTP_SECRET, OTP_TTL_SECONDS=60, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
RESEND_API_KEY, EMAIL_FROM="YourApp <no-reply@yourdomain.ng>"
R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,
R2_PUBLIC_BUCKET, R2_PRIVATE_BUCKET, R2_PUBLIC_BASE_URL
```

## 11. Next steps
1. ~~Scaffold Next.js + Prisma + Redis, seed States/LGAs, trades and categories.~~ Done (LGAs: Lagos + FCT only)
2. ~~Build the OTP auth (request, verify, session, logout).~~ Done
3. ~~Onboarding for each role.~~ Done (single form; portfolio/logo uploads still to add)
4. ~~Vendor products, then near-me search.~~ Done. Artisan near-me search: done (matches artisans whose own service radius covers the searcher). Contractor search: done. Contractors cover whole states (picked at onboarding; their own state is always included), so a contractor matches if they cover the searcher's state or their office is within 50 km. A GPS point is mapped to a state by the nearest LGA centre or state capital, which is approximate near borders until real state boundaries are loaded. Still to do: more store branches, portfolio uploads.
5. Public profiles, verification and admin review.

## Design system

- **Tokens** live in `src/app/globals.css` (`@theme`): ink (deep blue `#0B2E59`), sand (cool off-white panel), line (hairline borders), brand (mid blue `#1F5FA8`, `brand-50…900`), accent (warm yellow `#F5B82E` for the primary action), beige and sage (status pills). Emerald is reserved for "verified" and "available".
- **Type:** Bricolage Grotesque for display (`.font-display`: headings, prices, names) and Geist for body text.
- **Component classes** (in `@layer components`, so utilities can override them): `.card`, `.card-hover`, `.field` (inputs and selects with a custom chevron), `.btn`, `.btn-dark`, `.btn-outline`, `.btn-ghost`, `.btn-sm`/`.btn-lg`, `.chip`, `.badge-verified`/`.badge-brand`/`.badge-muted`, `.eyebrow`, `.container-page`, `.bg-blueprint` (the faint grid used on hero areas).
- **Header:** Find button on the left, logo centred, account on the right. **Find** opens a panel from the left (`components/find-menu.tsx`) to search artisans, contractors or materials with every option (location, trade/category, distance, verified, sort), prefilled from the page you are on. Phones keep the bottom tab bar.
- **Marketplace browsing:** search pages are a compact title, a sticky search bar with a **Filters** button, and card grids. Filters live in a slide-in side panel (`components/filter-drawer.tsx`, rendered into `<body>` via a portal), staged until "Show results". Applied filters show as removable chips, and the location is a pill that opens the panel. Cards are in `components/listing-cards.tsx` (ArtisanTile, ContractorTile, ProductTile). The home page is a storefront: a search banner, "Shop by category" (round outlined icons with live listing counts, Skills / Materials switch, swipeable on phones), and swipeable featured shelves for artisans, vendors, materials and contractors fed by `server/search/featured.ts`. Vendors have a public storefront at `/vendors/[id]` (products, stores, gated contact); `/vendor/*` is the vendor's own dashboard.
- **Shared components:** `components/ui.tsx` (Logo, Avatar with name-derived gradient, VerifiedBadge, EmptyState, Pagination, Fact, Panel), `components/profile.tsx` (public profile layout with sticky contact card), `components/site-nav.tsx` (desktop pill nav and mobile bottom tab bar), `components/account-button.tsx` (session-aware header button).
- **Layout:** sticky translucent header on all sizes. Phones get an app-style bottom tab bar (Home, Artisans, Contractors, Materials, Account), and desktop gets a centred pill nav. Components that read the path or the session sit inside `<Suspense>` so every page keeps a pre-rendered shell.
- **Motion:** subtle only (card lift on hover, floating hero cards, fade-up hero), and all of it is turned off under `prefers-reduced-motion`.
- **Icons:** `lucide-react`.

## 9. Mobile API (`/api/v1`) and the Expo app (`mobile/`)

The Expo SDK 58 app in `mobile/` uses a versioned JSON API served by this Next.js app.

- **Auth:** the same accounts as the web. `auth/login`, `auth/signup` + `auth/signup/verify`, `auth/password/forgot` + `auth/password/reset`
  and `auth/google/exchange` each return a session token. Google runs in the system browser: the app opens
  `/api/auth/google?app=<redirect>&challenge=<PKCE S256>`, gets a 60 s one-time code back, and swaps it with its verifier.
  The app sends it as `Authorization: Bearer <token>`. It's the same Redis session as the web cookie
  (`src/server/auth/session.ts` accepts either), so every server function and permission check works unchanged.
  `POST /api/v1/auth/logout` revokes it.
- **Shape:** `{ data }` or `{ error: { code, message } }`. Money in kobo, distances in km, dates as ISO strings.
  Types live in `src/lib/api/v1-types.ts` (no imports), which the app imports type-only.
- **Endpoints:** `me`, `lookups`, `discover`, `artisans`, `artisans/[id]`, `contractors`, `products`, `products/[id]`,
  `compare`, `conversations` (GET inbox / POST start a chat with `{ userId }`), `conversations/[id]` (GET thread / POST send),
  `notifications`, `notifications/[id]/read`, `bookings` (GET list / POST create), `bookings/[id]` (GET / POST `{ action, reason? }`:
  accept, decline, cancel, complete), `bookings/[id]/review` (POST), `providers/[userId]` (who a booking form is for).
- **Helpers:** `src/server/api/v1.ts` (`handler`, `ok`, `fail`, `requireMember`, CORS), `cards.ts` (search rows → cards), `me.ts`,
  `booking-detail.ts`. Booking routes reuse `createBooking`, `changeBooking` and `reviewBooking`, so rules, rate limits, chat messages
  and email alerts are the same as on the web.
- **Next endpoints to add:** contractor and vendor detail, onboarding, push-notification tokens.
