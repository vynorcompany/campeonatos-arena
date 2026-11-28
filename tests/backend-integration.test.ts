import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
// @ts-expect-error Shared deployment module.
import { readBackendBuild } from '../scripts/lib/backend-build.mjs';

test('independent API artifact preserves authentication and rejects frontend routes', {
  skip: process.env.GITHUB_ACTIONS !== 'true', timeout: 480_000,
}, () => {
  const database = new URL(process.env.DATABASE_URL || 'http://invalid');
  if (database.hostname !== '127.0.0.1' || database.port !== '55433' || database.pathname !== '/arena_goal' || database.username !== 'postgres') {
    throw new Error('Disposable local CI database required.');
  }
  // npm run build has built the API before the frontend. Exercise that same
  // artifact; rebuilding here would duplicate the build and race active tests.
  readBackendBuild(resolve('.'));
  execFileSync(process.execPath, ['scripts/backend-smoke-ci.mjs'], { timeout: 120_000, maxBuffer: 1024 * 1024 });
});
