import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { advanceRemoteRecovery } from '../services/recovery/advance-remote-recovery.mjs';
function config() { return { sources: [{ name: 'logical-database' }, { name: 'continuous-recovery' }], snapshots: [{ name: 'application-database', kind: 'postgres' }, { name: 'uploads', kind: 'files' }, { name: 'whatsapp-instances', kind: 'files' }, { name: 'whatsapp-database', kind: 'postgres' }, { name: 'redis', kind: 'redis' }, { name: 'postgres-health', kind: 'postgres-status' }, { name: 'frontend-application', kind: 'application', serviceRole: 'frontend' }, { name: 'backend-application', kind: 'application', serviceRole: 'backend' }], configurationServices: ['frontend', 'postgres', 'whatsapp', 'whatsapp-postgres', 'redis', 'logical-backup', 'backend'].map((name) => ({ name })) }; }
const destination = { client: {}, bucket: 'synthetic', key: Buffer.alloc(32), prefix: 'objects' };
const receipt = { file: 'objects/new.enc', bytes: 1, sha256: 'a'.repeat(64) };
function options(store: any, extra: any = {}) { return { config: config(), destination, commands: {}, getServiceVariables: async () => ({}), createSourceClient: () => ({}), snapshotTransport: {}, checkpointStore: store, recordPoint: async () => ({ file: 'objects/points/test.enc', bytes: 1, sha256: 'a'.repeat(64) }), ...extra }; }
test('validates old and new indexes before atomically advancing the checkpoint', async () => {
  let committed = false; const order: string[] = [];
  const store = { async read() { return { version: 'one', manifest: receipt }; }, async compareAndSwap(version: string, point: any) { assert.equal(version, 'one'); assert.equal(point.manifest, receipt); order.push('commit'); committed = true; return true; } };
  const result = await advanceRemoteRecovery(options(store, { loadIndex: async () => { order.push('verify'); return new Map(); }, run: async () => { order.push('capture'); return { manifest: receipt, componentCount: 17 }; } }));
  assert.equal(result.componentCount, 17); assert.equal(committed, true); assert.deepEqual(order, ['verify', 'capture', 'verify', 'commit']);
});
test('failed verification and concurrent advancement leave the old checkpoint untouched', async () => {
  let commits = 0, verifies = 0; const store = { async read() { return { version: 'one', manifest: receipt }; }, async compareAndSwap() { commits++; return false; } };
  await assert.rejects(advanceRemoteRecovery(options(store, { loadIndex: async () => { if (++verifies === 2) throw new Error('invalid new point'); return new Map(); }, run: async () => ({ manifest: receipt, componentCount: 17 }) })), /invalid new point/); assert.equal(commits, 0);
  await assert.rejects(advanceRemoteRecovery(options(store, { loadIndex: async () => new Map(), run: async () => ({ manifest: receipt, componentCount: 17 }) })), /concurrently/); assert.equal(commits, 1);
});
test('requires explicit baseline when no prior checkpoint exists', async () => {
  const store = { async read() { return null; }, async compareAndSwap() { throw new Error('unexpected commit'); } };
  await assert.rejects(advanceRemoteRecovery(options(store)), /baseline is not authorized/);
});
test('initial baseline may seed reuse from an authenticated legacy index', async () => {
  const seed = new Map([['logical-database', new Map()]]); let committed = false;
  const store = { async read() { return null; }, async compareAndSwap(version: null) { assert.equal(version, null); committed = true; return true; } };
  const point = await advanceRemoteRecovery(options(store, { allowInitialBaseline: true, legacyEnvelope: Buffer.from('synthetic'), importLegacy: async () => ({ sources: seed }), loadIndex: async () => new Map(), run: async ({ previousSources }: any) => { assert.equal(previousSources, seed); return { manifest: receipt, componentCount: 17 }; } }));
  assert.equal(point.componentCount, 17); assert.equal(committed, true);
});
test('a legacy index cannot override an existing checkpoint', async () => {
  const store = { async read() { return { version: 'one', manifest: receipt }; }, async compareAndSwap() { return true; } };
  await assert.rejects(advanceRemoteRecovery(options(store, { legacyEnvelope: Buffer.from('synthetic') })), /only allowed/);
});
test('passes authenticated prior application receipts to the next point', async () => {
  const sources = new Map(), entries = new Map([['snapshot:frontend-application', receipt]]);
  const store = { async read() { return { version: 'one', manifest: receipt }; }, async compareAndSwap() { return true; } };
  await advanceRemoteRecovery(options(store, { loadIndex: async () => ({ sources, entries }), run: async (value: any) => { assert.equal(value.previousSources, sources); assert.equal(value.previousSnapshots, entries); return { manifest: receipt, componentCount: 17 }; } }));
});
test('does not advance a checkpoint when its history catalog cannot be written', async () => {
  let committed = false;
  const store = { async read() { return { version: 'one', manifest: receipt }; }, async compareAndSwap() { committed = true; return true; } };
  await assert.rejects(advanceRemoteRecovery(options(store, { loadIndex: async () => new Map(), run: async () => ({ manifest: receipt, componentCount: 17 }), recordPoint: async () => { throw Error('catalog failed'); } })), /catalog failed/);
  assert.equal(committed, false);
});
test('an interruption after catalog creation does not advance the checkpoint', async () => {
  let committed = false, stopped = false;
  const store = { async read() { return { version: 'one', manifest: receipt }; }, async compareAndSwap() { committed = true; return true; } };
  await assert.rejects(advanceRemoteRecovery(options(store, { loadIndex: async () => new Map(), run: async () => ({ manifest: receipt, componentCount: 17 }), recordPoint: async () => { stopped = true; return { file: 'objects/points/test.enc', bytes: 1, sha256: 'a'.repeat(64) }; }, guard: () => { if (stopped) throw Error('interrupted'); } })), /interrupted/);
  assert.equal(committed, false);
});
