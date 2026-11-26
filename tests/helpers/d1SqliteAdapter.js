import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');

/**
 * Lightweight Cloudflare D1-compatible wrapper around Node's built-in `node:sqlite` DatabaseSync
 * so Worker routes and CSV services run against real SQL migrations & seed data in tests.
 */
export function createInMemoryD1(withSeed = true) {
  const sqlite = new DatabaseSync(':memory:');
  const mig1 = fs.readFileSync(path.join(ROOT, 'database/migrations/0001_initial_schema.sql'), 'utf8');
  const mig2 = fs.readFileSync(path.join(ROOT, 'database/migrations/0002_indexes_and_views.sql'), 'utf8');
  sqlite.exec(mig1);
  sqlite.exec(mig2);

  if (withSeed) {
    const seed = fs.readFileSync(path.join(ROOT, 'database/seed/seed.sql'), 'utf8');
    sqlite.exec(seed);
  }

  function makePrepared(sql, boundArgs = []) {
    return {
      bind(...args) {
        return makePrepared(sql, args);
      },
      async all() {
        const stmt = sqlite.prepare(sql);
        const results = stmt.all(...boundArgs);
        return { results, success: true };
      },
      async first() {
        const stmt = sqlite.prepare(sql);
        const row = stmt.get(...boundArgs);
        return row === undefined ? null : row;
      },
      async run() {
        const stmt = sqlite.prepare(sql);
        const res = stmt.run(...boundArgs);
        return { success: true, meta: { changes: res.changes } };
      },
    };
  }

  return {
    _sqlite: sqlite,
    prepare(sql) {
      return makePrepared(sql, []);
    },
  };
}
