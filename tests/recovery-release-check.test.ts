import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { checkRecoveryRelease } from '../services/recovery/release-check.mjs';
test('accepts only a versioned release matching the configured revision', async () => {
  const revision = 'a'.repeat(40), releasesRoot = '/test/releases', actual = `${releasesRoot}/${revision}/services/recovery/release-check.mjs`;
  const base = { configPath: '/private/config.json', modulePath: '/test/current/release-check.mjs', releasesRoot, read: async () => Buffer.from(JSON.stringify({ revision })), resolveReal: async (path: string) => path === releasesRoot ? releasesRoot : actual };
  assert.equal(await checkRecoveryRelease(base), revision);
  assert.equal(await checkRecoveryRelease({ ...base, prefix: 'archive', checkpointKey: 'archive/state/current.enc' }), revision);
  await assert.rejects(checkRecoveryRelease({ ...base, prefix: 'archive', checkpointKey: 'archive/validation/current.enc' }), /production recovery checkpoint/);
  await assert.rejects(checkRecoveryRelease({ ...base, prefix: '' }), /production recovery checkpoint/);
  await assert.rejects(checkRecoveryRelease({ ...base, read: async () => Buffer.from(JSON.stringify({ revision: 'b'.repeat(40) })) }), /does not match/);
  await assert.rejects(checkRecoveryRelease({ ...base, resolveReal: async (path: string) => path === releasesRoot ? releasesRoot : '/test/worktree/release-check.mjs' }), /versioned release/);
});
