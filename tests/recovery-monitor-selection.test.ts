import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { recoveryMonitorFiles, reportRecovery } from '../services/recovery/monitor.mjs';
test('does not let the legacy local check overwrite remote monitoring', () => {
  assert.deepEqual(recoveryMonitorFiles({}).map((item: any) => item[0]), ['independent-copy', 'pitr-drill']);
  assert.deepEqual(recoveryMonitorFiles({ remoteReportToApp: true }).map((item: any) => item[0]), ['pitr-drill']);
});
test('sends only the technical status and reports delivery failures', async () => {
  const config = { notificationServiceId: 'synthetic', appOrigin: 'https://example.invalid', directory: '/private' };
  let recorded = false;
  const options = { loadVariables: async () => ({ RECOVERY_MONITOR_SECRET: 's'.repeat(64) }), send: async (url: URL, request: any) => { assert.equal(url.pathname, '/api/jobs/recovery-monitor'); assert.deepEqual(JSON.parse(request.body), { kind: 'independent-copy', ok: true }); return { ok: true }; }, recordFailure: async () => { recorded = true; } };
  assert.equal(await reportRecovery(config, 'independent-copy', true, options), true); assert.equal(recorded, false);
  assert.equal(await reportRecovery(config, 'independent-copy', true, { ...options, send: async () => ({ ok: false }) }), false); assert.equal(recorded, true);
});
