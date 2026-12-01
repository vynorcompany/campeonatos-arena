import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { remoteDestinationSettings, runConfiguredRemoteRecovery } from '../services/recovery/remote-runtime.mjs';
const env = { ARENA_REMOTE_ENDPOINT: 'https://example.invalid', ARENA_REMOTE_BUCKET: 'synthetic', ARENA_REMOTE_ACCESS_KEY: 'synthetic-key', ARENA_REMOTE_SECRET_KEY: 'synthetic-secret', ARENA_REMOTE_PREFIX: 'archive' };
test('requires encrypted S3 destination settings without credentials in the endpoint', () => {
  assert.equal(remoteDestinationSettings(env).prefix, 'archive');
  assert.equal(remoteDestinationSettings(env).checkpointKey, 'archive/state/current.enc');
  assert.equal(remoteDestinationSettings({ ...env, ARENA_REMOTE_CHECKPOINT_KEY: 'archive/validation/current.enc' }).checkpointKey, 'archive/validation/current.enc');
  for (const bad of [{ ...env, ARENA_REMOTE_ENDPOINT: 'http://example.invalid' }, { ...env, ARENA_REMOTE_ENDPOINT: 'https://user:password@example.invalid' }, { ...env, ARENA_REMOTE_PREFIX: '../archive' }, { ...env, ARENA_REMOTE_SECRET_KEY: '' }, { ...env, ARENA_REMOTE_CHECKPOINT_KEY: 'outside/current.enc' }, { ...env, ARENA_REMOTE_CHECKPOINT_KEY: 'archive/../current.enc' }]) assert.throws(() => remoteDestinationSettings(bad), /Invalid/);
});
test('rejects non-private key permissions before initializing S3', async () => {
  let initialized = false; class Client { constructor() { initialized = true; } }
  const config = { keyFile: '/private/key', directory: '/private/archive', identityFile: '/private/identity', knownHosts: '/private/hosts', projectId: 'synthetic', environmentId: 'synthetic' };
  await assert.rejects(runConfiguredRemoteRecovery({ config, env, sdk: { S3Client: Client }, inspect: async () => ({ mode: 0o644 }) }), /private/); assert.equal(initialized, false);
});
