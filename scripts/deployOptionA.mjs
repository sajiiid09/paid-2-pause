import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WRANGLER_CONFIG_PATH = path.join(ROOT, 'wrangler.jsonc');
const DB_NAME = 'paid-to-pause-db';

function run(cmd, opts = {}) {
  return execSync(cmd, {
    cwd: ROOT,
    stdio: opts.silent ? 'pipe' : 'inherit',
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
}

function putSecret(name, value) {
  const res = spawnSync('npx', ['wrangler', 'secret', 'put', name], {
    cwd: ROOT,
    input: `${value}\n`,
    encoding: 'utf8',
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (res.status !== 0) {
    throw new Error(`Failed setting Cloudflare Worker secret: ${name}`);
  }
}

function main() {
  console.log('\n=== Paid to Pause — Option A Automated Cloudflare Deployment ===\n');

  // 1. Check Cloudflare Authentication
  const whoami = spawnSync('npx', ['wrangler', 'whoami'], { cwd: ROOT, encoding: 'utf8' });
  if (whoami.status !== 0 || whoami.stdout.includes('not authenticated')) {
    console.error('Not logged in to Cloudflare yet. Running `npx wrangler login` now...');
    execSync('npx wrangler login', { cwd: ROOT, stdio: 'inherit' });
  } else {
    console.log('✔ Cloudflare Wrangler authenticated.');
  }

  // 2. Provision or Locate Remote D1 Database (`paid-to-pause-db`)
  console.log(`\nChecking Cloudflare D1 database "${DB_NAME}"...`);
  let dbUuid = null;

  try {
    const listJson = run('npx wrangler d1 list --json', { silent: true });
    const parsed = JSON.parse(listJson);
    const found = Array.isArray(parsed) ? parsed.find((d) => d.name === DB_NAME) : null;
    if (found?.uuid) {
      dbUuid = found.uuid;
      console.log(`✔ Found existing D1 database "${DB_NAME}" (${dbUuid}).`);
    }
  } catch {}

  if (!dbUuid) {
    console.log(`Creating remote D1 database "${DB_NAME}"...`);
    const createOut = run(`npx wrangler d1 create ${DB_NAME}`, { silent: true });
    const uuidMatch = createOut.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (!uuidMatch) {
      console.error(createOut);
      throw new Error('Could not parse D1 database_id UUID from wrangler output');
    }
    dbUuid = uuidMatch[0];
    console.log(`✔ Created remote D1 database "${DB_NAME}" (${dbUuid}).`);
  }

  // 3. Patch `wrangler.jsonc` with real D1 `database_id`
  const rawConfig = fs.readFileSync(WRANGLER_CONFIG_PATH, 'utf8');
  const updatedConfig = rawConfig.replace(
    /"database_id":\s*"[^"]+"/,
    `"database_id": "${dbUuid}"`
  );
  fs.writeFileSync(WRANGLER_CONFIG_PATH, updatedConfig);
  console.log('✔ Updated wrangler.jsonc with production D1 database_id.');

  // 4. Apply Remote D1 Schema Migrations
  console.log('\nApplying D1 migrations to remote Cloudflare database...');
  run(`npx wrangler d1 migrations apply ${DB_NAME} --remote`);

  // 5. Seed Remote D1 ONLY if `venues` table is currently empty (protects live production edits!)
  let existingVenueCount = 0;
  try {
    const countJson = run(
      `npx wrangler d1 execute ${DB_NAME} --remote --command "SELECT COUNT(*) AS cnt FROM venues;" --json`,
      { silent: true }
    );
    const parsedCount = JSON.parse(countJson);
    existingVenueCount = Number(parsedCount?.[0]?.results?.[0]?.cnt || 0);
  } catch {}

  if (existingVenueCount === 0) {
    console.log('\nSeeding remote D1 with initial 125 researched Dhaka venues, 45 areas & 8 campuses...');
    run('node scripts/buildSeedSql.mjs');
    run(`npx wrangler d1 execute ${DB_NAME} --remote --file=./database/seed/seed.sql`);
    console.log('✔ Remote D1 seeded.');
  } else {
    console.log(`✔ Remote D1 already contains ${existingVenueCount} venues — skipping seed to preserve live data.`);
  }

  // 6. Build Vite Frontend & Deploy Unified Worker + Static Assets + Custom Domain (`paid2pause.sajiid.me`)
  console.log('\nBuilding production Vite React bundle...');
  run('npm run build');

  console.log('\nDeploying Unified Worker + Static Assets to https://paid2pause.sajiid.me ...');
  run('npx wrangler deploy');

  // 7. Configure Worker Secrets Safely (after Worker exists on Cloudflare)
  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL || 'admin@sajiid.me';
  const generatedPassword =
    process.env.ADMIN_BOOTSTRAP_PASSWORD ||
    `P2P-${crypto.randomBytes(9).toString('base64url')}!26`;
  const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

  console.log('\nConfiguring encrypted Cloudflare Worker secrets...');
  putSecret('ADMIN_BOOTSTRAP_EMAIL', adminEmail);
  putSecret('ADMIN_BOOTSTRAP_PASSWORD', generatedPassword);
  putSecret('SESSION_SECRET', sessionSecret);
  if (process.env.GOOGLE_MAPS_SERVER_KEY) {
    putSecret('GOOGLE_MAPS_SERVER_KEY', process.env.GOOGLE_MAPS_SERVER_KEY);
  }

  console.log('\n================================================================');
  console.log('🚀 DEPLOYMENT COMPLETE!');
  console.log('Public Website : https://paid2pause.sajiid.me');
  console.log('Admin Studio   : https://paid2pause.sajiid.me/admin');
  console.log(`Admin Email    : ${adminEmail}`);
  if (!process.env.ADMIN_BOOTSTRAP_PASSWORD) {
    console.log(`Admin Password : ${generatedPassword}  (Save this now — not stored in Git!)`);
  }
  console.log('================================================================\n');
}

main();
