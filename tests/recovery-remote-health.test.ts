import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { checkRecoveryFreshness, checkRecoveryServiceResult, runReportedRemoteHealth } from '../services/recovery/remote-recovery-health.mjs';
const checkpoint = { manifest: { file: 'synthetic' } }, now = Date.parse('2026-12-01T12:00:00Z');
test('accepts a recent authenticated manifest without claiming full object verification', () => {
  const result = checkRecoveryFreshness({ checkpoint, manifest: { startedAt: '2026-12-01T10:50:00Z', completedAt: '2026-12-01T11:00:00Z' }, now });
  assert.equal(result.ageMs, 4200000); assert.equal(result.objectIntegrityChecked, false);
});
test('does not report success if the latest backup service failed', () => {
  assert.doesNotThrow(() => checkRecoveryServiceResult(() => 'success\n'));
  assert.throws(() => checkRecoveryServiceResult(() => 'exit-code\n'), /failed/);
  assert.throws(() => checkRecoveryServiceResult(() => { throw Error('systemd unavailable'); }), /unavailable/);
});
test('rejects missing, stale, future or malformed points', () => {
  for (const input of [
    { checkpoint: null, manifest: { completedAt: '2026-12-01T11:00:00Z' } },
    { checkpoint, manifest: { completedAt: '2026-12-01T09:59:00Z' } },
    { checkpoint, manifest: { completedAt: '2026-12-01T12:01:00Z' } },
    { checkpoint, manifest: { completedAt: 'invalid' } },
    { checkpoint, manifest: { startedAt: '2026-12-01T09:00:00Z', completedAt: '2026-12-01T11:59:00Z' } },
    { checkpoint, manifest: { startedAt: '2026-12-01T11:59:00Z', completedAt: '2026-12-01T11:58:00Z' } },
  ]) assert.throws(() => checkRecoveryFreshness({ ...input, now }));
});
test('reports the remote health to the existing technical monitor when enabled', async () => {
  const config = { remoteReportToApp: true, notificationServiceId: 'synthetic', appOrigin: 'https://example.invalid', directory: '/private' }, calls: any[] = [];
  const report = async (_config: any, kind: string, ok: boolean) => { calls.push({ kind, ok }); return true; };
  const result = await runReportedRemoteHealth({ config, report, health: async () => ({ completedAt: 'synthetic' }) });
  assert.equal(result.completedAt, 'synthetic'); assert.deepEqual(calls, [{ kind: 'independent-copy', ok: true }]);
  await assert.rejects(runReportedRemoteHealth({ config, report, health: async () => { throw Error('stale'); } }), /stale/);
  assert.deepEqual(calls.at(-1), { kind: 'independent-copy', ok: false });
  await assert.rejects(runReportedRemoteHealth({ config, report: async () => false, health: async () => ({}) }), /delivery failed/);
});
test('does not report when remote monitoring is not enabled', async () => {
  let sent = false;
  await runReportedRemoteHealth({ config: {}, report: async () => { sent = true; return true; }, health: async () => ({}) });
  assert.equal(sent, false);
});
