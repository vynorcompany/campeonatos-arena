import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { arenaRecoveryContract } from '../services/recovery/arena-recovery-contract.mjs';

function config() {
  return {
    sources: ['logical-database', 'continuous-recovery'].map((name) => ({ name })),
    snapshots: [
      { name: 'application-database', kind: 'postgres' }, { name: 'uploads', kind: 'files' },
      { name: 'whatsapp-instances', kind: 'files' }, { name: 'whatsapp-database', kind: 'postgres' },
      { name: 'redis', kind: 'redis' }, { name: 'postgres-health', kind: 'postgres-status' },
      { name: 'frontend-application', kind: 'application', serviceRole: 'frontend' },
      { name: 'backend-application', kind: 'application', serviceRole: 'backend' },
    ],
    configurationServices: ['frontend', 'postgres', 'whatsapp', 'whatsapp-postgres', 'redis', 'logical-backup', 'backend'].map((name) => ({ name })),
  };
}
test('retains all configured recovery components and additional sources', () => {
  const c = config(); c.sources.push({ name: 'extra' });
  const result = arenaRecoveryContract(c);
  assert.equal(result.length, 18); assert.ok(result.includes('source:continuous-recovery')); assert.ok(result.includes('source:extra')); assert.ok(result.includes('snapshot:application-database'));
});
test('rejects omitted PITR, tenant database, uploads or application role', () => {
  for (const name of ['application-database', 'uploads', 'backend-application']) {
    const c = config(); c.snapshots = c.snapshots.filter((s) => s.name !== name);
    assert.throws(() => arenaRecoveryContract(c), /missing/);
  }
  const missingSource = config(); missingSource.sources.pop(); assert.throws(() => arenaRecoveryContract(missingSource), /missing/);
  const mixedRoles = config(); mixedRoles.snapshots.find((s) => s.name === 'backend-application')!.serviceRole = 'frontend'; assert.throws(() => arenaRecoveryContract(mixedRoles), /missing/);
});
test('rejects duplicate sources or missing configuration', () => {
  const duplicate = config(); duplicate.sources.push({ name: 'logical-database' }); assert.throws(() => arenaRecoveryContract(duplicate), /Invalid/);
  const missing = config(); missing.configurationServices.pop(); assert.throws(() => arenaRecoveryContract(missing), /missing/);
});
