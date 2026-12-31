# Xera mobile (Expo SDK 58)

The iOS and Android app for Xera. It talks to the web app's JSON API (`/api/v1`, in the folder above).

## Run it

1. Start the web app (it serves the API) from the repo root: `npm run dev` (port 3000).
2. In this folder:

   ```bash
   npm install
   npx expo start
   ```

3. Scan the QR code with **Expo Go** on your phone (same Wi-Fi as your computer).
   Every package used is included in Expo Go, so no custom build is needed yet.

In development the app calls the computer running Metro on port 3000. For other setups copy
`.env.example` to `.env.local` and set `EXPO_PUBLIC_API_URL`.

Sign-in uses the same accounts as the web: email and password, or Google. A new account confirms its email once with a code; in development that code is printed in the web server's log.

Google opens in the system browser and comes back to the app (`xera://auth/google`, or Expo Go's `exp://` address in development). It needs Google set up on the web server; nothing extra in the app.

## What's here

| Path | What it is |
| --- | --- |
| `src/app/(tabs)/` | Home, Discover, Jobs, Messages, Profile. Jobs is open to visitors; Bookings opens from Profile |
| `src/app/sign-in.tsx` | Sign in, create account (one-time email code), forgot password, Google |
| `src/lib/google.ts` | Google sign-in via the system browser + PKCE |
| `src/app/area.tsx` | "Use my location" or pick a state and LGA |
| `src/app/artisans/[id].tsx`, `products/[id].tsx` | Profiles and products, with "Compare prices" |
| `src/app/messages/[id].tsx` | Chat thread (polls every 5 s) |
| `src/app/book/[userId].tsx` | Book an artisan or contractor |
| `src/app/bookings/` | Bookings list and detail: accept, decline, cancel, mark done, review |
| `src/lib/chat.ts` | "Message" buttons: open or start a chat |
| `src/lib/api.ts` | API client: base URL, bearer token, typed errors |
| `src/lib/auth.tsx`, `area.tsx` | Sign-in state and the chosen area |
| `src/theme.ts`, `DESIGN.md` | Design tokens and the rules behind them; every screen follows [docs/UX-LAWS.md](../docs/UX-LAWS.md) |
| `src/components/ui/` | The reusable UI kit (import from `@/components/ui`) |
| `src/app/welcome.tsx`, `src/app/location.tsx`, `src/app/setup.tsx` | First-launch tour → location permission (expo-location, asked once, explained before the system prompt) → role setup after the first sign-in (`POST /api/v1/onboarding`) |
| `src/lib/area.tsx` | Where results are measured from: GPS (rounded to ~100 m before sending, place name from the phone's geocoder) or a chosen LGA; permission state |
| `src/app/(tabs)/_layout.web.tsx` | Bottom tab bar for the web build only (phones use native tabs) |

API types come straight from the web repo (`../src/lib/api/v1-types.ts`, imported as `@xera/api`).
They're type-only imports, so nothing from the web code is bundled into the app.

## Still on the web (opened in an in-app browser)

Contractor profiles, onboarding, profile editing and vendor tools.
Each needs an API endpoint before it can become a native screen.

## Checks

```bash
npx tsc --noEmit
npx eslint src
npx expo-doctor
```

Builds for the stores: `npx eas-cli@latest build` (iOS builds run in the cloud, so no Mac is needed).
