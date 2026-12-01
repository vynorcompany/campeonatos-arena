import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { main } from '../services/recovery/remote-recovery-cli.mjs';
test('requires a private absolute config and forwards it without logging', async () => {
  await assert.rejects(main({ env: { ARENA_RECOVERY_CONFIG: 'relative' } }), /absolute/);
  let invoked = false;
  const result = await main({ env: { ARENA_RECOVERY_CONFIG: '/private/synthetic.json' }, sdk: {}, read: async () => Buffer.from('{"revision":"synthetic"}'), run: async ({ config }: any) => { invoked = true; assert.equal(config.revision, 'synthetic'); return { componentCount: 17 }; } });
  assert.equal(invoked, true); assert.equal(result.componentCount, 17);
});
test('loads private service credentials without requiring secrets in the environment', async () => {
  const env = { ARENA_RECOVERY_CONFIG: '/private/config.json', CREDENTIALS_DIRECTORY: '/run/credentials/test' };
  const read = async (path: string) => Buffer.from(path.endsWith('arena-remote.json') ? JSON.stringify({ accessKeyId: 'synthetic-id', secretAccessKey: 'synthetic-secret' }) : '{}');
  await main({ env, read, sdk: {}, run: async ({ env: actual }: any) => { assert.equal(actual.ARENA_REMOTE_ACCESS_KEY, 'synthetic-id'); assert.equal(actual.ARENA_REMOTE_SECRET_KEY, 'synthetic-secret'); return {}; } });
  assert.equal(Object.hasOwn(env, 'ARENA_REMOTE_SECRET_KEY'), false);
  await assert.rejects(main({ env: { ...env, ARENA_REMOTE_SECRET_KEY: 'unexpected' }, read, sdk: {}, run: async () => ({}) }), /credential configuration/);
  await assert.rejects(main({ env: { ...env, CREDENTIALS_DIRECTORY: 'relative' }, read, sdk: {}, run: async () => ({}) }), /credential configuration/);
});
test('routes health checks separately and rejects unknown operations', async () => {
  const env = { ARENA_RECOVERY_CONFIG: '/private/config.json' };
  const result = await main({ env, sdk: {}, read: async () => Buffer.from('{}'), operation: 'health', health: async () => ({ completedAt: 'synthetic' }), run: async () => { throw Error('unexpected backup'); } });
  assert.equal(result.completedAt, 'synthetic');
  await assert.rejects(main({ env, sdk: {}, operation: 'unknown' }), /operation/);
});
