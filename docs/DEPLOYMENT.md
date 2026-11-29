# Cloudflare Deployment Guide (`paid2pause.sajiid.me`)

Your domain `sajiid.me` is already delegated to Cloudflare nameservers (`elisabeth.ns.cloudflare.com`, `elmo.ns.cloudflare.com`), and `paid2pause.sajiid.me` has no conflicting DNS records.

Below are two complete deployment workflows:
- **Method A (Recommended — Fastest & Simplest)**: **Unified Cloudflare Worker + Static Assets** serving both the React + Vite website and the `/api/*` + D1 backend on `https://paid2pause.sajiid.me` in a single deploy command (zero CORS setup, automatic SSL, dynamic SEO tags).
- **Method B (Alternative Git-Driven Split)**: **Cloudflare Pages** (`paid2pause.sajiid.me`) for the frontend + **Cloudflare Worker** (`api.paid2pause.sajiid.me`) for the API.

---

## Step 1 — Authenticate Wrangler & Create the Production D1 Database

Run these commands from `/Users/sajidmahmud/Documents/paid2pause`:

```bash
# 1. Log in to your Cloudflare account via browser OAuth
npx wrangler login

# 2. Verify your Cloudflare account is connected
npx wrangler whoami

# 3. Create the production Cloudflare D1 database
npx wrangler d1 create paid-to-pause-db
```

Wrangler will print a `database_id` UUID like `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`.  
Open `wrangler.jsonc` and replace `"00000000-0000-0000-0000-000000000000"` with that exact `database_id`:

```jsonc
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "paid-to-pause-db",
      "database_id": "PASTE_YOUR_REAL_D1_UUID_HERE",
      "migrations_dir": "database/migrations"
    }
  ]
```

---

## Step 2 — Apply Migrations & Seed Initial Dhaka Dataset on Remote D1

```bash
# Apply 0001 and 0002 schema migrations to remote Cloudflare D1
npm run db:migrate:remote

# Populate remote D1 with the 125 researched Dhaka venues, 45 areas, and 8 campuses
npm run db:seed:remote
```

---

## Step 3 — Set Production Secrets (Never Committed to Git)

```bash
# 1. Set your Admin Studio login email & strong password
npx wrangler secret put ADMIN_BOOTSTRAP_EMAIL
# Enter e.g.: admin@sajiid.me

npx wrangler secret put ADMIN_BOOTSTRAP_PASSWORD
# Enter a strong password (hashed with PBKDF2-SHA256 on first login)

# 2. Set a 32+ character session signing secret
openssl rand -hex 32 | npx wrangler secret put SESSION_SECRET

# 3. (Optional) Set your restricted server-side Google Maps Places/Routes key
npx wrangler secret put GOOGLE_MAPS_SERVER_KEY

# MapTiler basemap key (used only by the Worker's cached /api/map proxy)
npx wrangler secret put MAPTILER_KEY
```

*(Optional Frontend Google Maps Browser Key)*: If you have an HTTP-referrer-restricted Google Maps JavaScript API key (restricted to `https://paid2pause.sajiid.me/*`), create `frontend/.env.production`:
```ini
VITE_GOOGLE_MAPS_BROWSER_KEY=your_browser_restricted_key_here
```
*(If omitted, the interactive OpenStreetMap + Leaflet Dhaka map works automatically at zero cost.)*

---

## Step 4A — Deploy via Unified Cloudflare Worker + Static Assets (Recommended)

1. Enable automatic custom-domain binding in `wrangler.jsonc` by uncommenting the `routes` block at the bottom of `wrangler.jsonc`:
   ```jsonc
   "routes": [
     {
       "pattern": "paid2pause.sajiid.me",
       "custom_domain": true
     }
   ]
   ```
2. Build the React + Vite frontend and deploy everything to Cloudflare in one command:
   ```bash
   npm run deploy
   ```
3. **What Cloudflare does automatically**:
   - Uploads `frontend/dist` to Cloudflare's free edge static asset network.
   - Deploys `worker/src/index.js` connected to `paid-to-pause-db`.
   - Creates the proxied Worker Custom Domain DNS record for `paid2pause.sajiid.me` inside your `sajiid.me` zone without touching any other DNS records!
   - Issues an edge TLS/HTTPS certificate for `https://paid2pause.sajiid.me`.

*(You can also attach `paid2pause.sajiid.me` in the Cloudflare Dashboard under **Compute (Workers) -> Workers & Pages -> paid-to-pause -> Settings -> Domains & Routes -> Add -> Custom Domain -> `paid2pause.sajiid.me`**.)*

---

## Step 4B — Alternative: Deploy Frontend on Cloudflare Pages + API on Workers

If you prefer connecting a GitHub repository to **Cloudflare Pages** separately:

1. **Deploy the API Worker on `api.paid2pause.sajiid.me`**:
   - In `wrangler.jsonc`, set `"routes": [{ "pattern": "api.paid2pause.sajiid.me", "custom_domain": true }]` and run `npx wrangler deploy`.
2. **Create a Cloudflare Pages Project**:
   - Push this repository to GitHub.
   - In **Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git**, select the repo.
   - Set **Root directory**: `frontend`
   - Set **Build command**: `npm run build`
   - Set **Build output directory**: `dist`
   - Add Environment Variable: `VITE_API_BASE_URL` = `https://api.paid2pause.sajiid.me` (and optionally `VITE_GOOGLE_MAPS_BROWSER_KEY`).
   - Add a `frontend/public/_redirects` file containing `/* /index.html 200` for Pages SPA fallback.
3. **Attach Custom Domain to Pages**:
   - Inside your Cloudflare Pages project -> **Custom domains -> Set up a custom domain** -> enter `paid2pause.sajiid.me`. Cloudflare automatically adds the `CNAME` record on `sajiid.me` and provisions HTTPS.

---

## Step 5 — Optional Cloudflare R2 Menu Image Storage

If you enable R2 in your Cloudflare dashboard:
```bash
npx wrangler r2 bucket create paid-to-pause-media
```
Then uncomment `r2_buckets` in `wrangler.jsonc` and re-run `npm run deploy`.

---

## Step 6 — Post-Deploy Verification & Rollback

```bash
# Verify HTTPS, HTTP 200, and security headers
curl -I https://paid2pause.sajiid.me

# Verify live D1 API
curl -s https://paid2pause.sajiid.me/api/public/meta | head -c 400

# Verify XML Sitemap
curl -s https://paid2pause.sajiid.me/sitemap.xml | head -n 20
```

- **Admin Studio URL**: `https://paid2pause.sajiid.me/admin`
- **Worker Version Rollback**: Run `npx wrangler deployments list` followed by `npx wrangler rollback` to revert to the previous Worker + Static Assets deployment immediately.
## Step 7 — Automatic Production Deployment on Every Push to `main`

Your repository includes **`.github/workflows/deploy.yml`** and is pushed to `git@github.com:sajiiid09/paid-2-pause`. You can keep `https://paid2pause.sajiid.me` auto-deploying on every `main` branch update using **either** of these 1-minute setups:

### Option 1 (Zero-Token — Native Cloudflare Workers Git Integration)
1. Open **Cloudflare Dashboard → Compute (Workers) → Workers & Pages → `paid-to-pause` → Settings → Build**.
2. Click **Connect** under **Git Repository** and choose **`sajiiid09/paid-2-pause`** (`main` branch).
3. Set:
   - **Build command**: `npm run setup && npm run build`
   - **Deploy command**: `npx wrangler deploy`
4. Click **Save**. Every commit pushed or merged to `main` will automatically build and deploy live to `https://paid2pause.sajiid.me`.

### Option 2 (GitHub Actions CI/CD — `.github/workflows/deploy.yml`)
`CLOUDFLARE_ACCOUNT_ID` (`0d52490c0c1248469e185afbf4b996d5`) is already configured in your GitHub repository secrets. Simply add one Cloudflare API Token:
1. In **Cloudflare Dashboard → My Profile → API Tokens → Create Token**, choose **Edit Cloudflare Workers** template (include **D1 Edit** permission) and copy the token.
2. Run once in terminal (or paste in GitHub **Settings → Secrets and variables → Actions**):
   ```bash
   gh secret set CLOUDFLARE_API_TOKEN
   ```
3. Every `git push origin main` will automatically run `npm test`, apply any new D1 migrations, build `frontend/dist`, and deploy to `https://paid2pause.sajiid.me`.

