# Paid to Pause

> Find something worth doing around Dhaka without spending more than you can afford.

![Paid to Pause map view](./docs/preview.jpg)

A budget-first discovery app for Dhaka (`৳ BDT`) to find food, cafés, gaming zones, sports & turf, museums, parks, campus hangouts, and free places—complete with an interactive map, bill splitter, outing planner, and English/বাংলা support.

## Setup

**Prerequisites:** Node.js 18+

```bash
# 1. Install dependencies
npm run setup

# 2. Copy local environment variables
cp .dev.vars.example .dev.vars

# 3. Initialize and seed the local database
npm run db:init:local

# 4. Build and run locally (http://localhost:8787)
npm run preview
```

For hot-reloading during development, run the API and frontend in separate terminals and open `http://localhost:5173`:

```bash
npm run dev:worker
npm run dev:frontend
```

## Tests

```bash
npm test
```

## Store apps

`npm run aab` in `frontend/` builds the signed Google Play bundle. Steps, listing text and form answers for Google Play and Microsoft Store are in [docs/store/](docs/store/README.md). Open `/?app=1` on the local site to see the app screens in a browser. The AI guide needs `GEMINI_API_KEY` (see `.dev.vars.example`).

## Android app (APK)

The Android app is the same React frontend packaged with [Capacitor](https://capacitorjs.com) (`frontend/android/`). It talks to the production API at `https://paid2pause.sajiid.me` (`frontend/.env.mobile`), so the Worker's `ALLOWED_ORIGINS` must include `https://localhost` (the app's origin).

The signed APK is served from `frontend/public/downloads/paid2pause.apk` and linked by the **Download APK** button on the Home page (hidden inside the app).

Rebuild after changing the frontend:

```bash
cd frontend
npm run apk   # mobile build → cap sync → gradle assembleRelease → copies APK into public/downloads/
```

Requirements: Android SDK (`~/Library/Android/sdk`) and JDK 21 (Android Studio's bundled JBR is used by default).

Release signing uses `frontend/android/paid2pause-release.keystore` + `frontend/android/keystore.properties`. Both are gitignored. **Back them up**: Android only installs updates signed with the same key. Bump `versionCode`/`versionName` in `frontend/android/app/build.gradle` for each new release.
