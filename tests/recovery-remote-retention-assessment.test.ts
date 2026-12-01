import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { assessRemoteRetention } from '../services/recovery/remote-retention-assessment.mjs';
class List { constructor(public input: any) {} }
const digest = 'a'.repeat(64), oldTime = '2025-10-01T00:00:00Z', newTime = '2026-12-01T11:00:00Z';
function fixture() {
  const records: any = {
    'archive/points/old.enc': { manifest: { file: 'archive/old-manifest.enc', bytes: 1, sha256: digest }, startedAt: oldTime, completedAt: oldTime, componentCount: 1 },
    'archive/points/new.enc': { manifest: { file: 'archive/new-manifest.enc', bytes: 1, sha256: digest }, startedAt: newTime, completedAt: newTime, componentCount: 1 },
  };
  const checkpoint = { version: 'stable', manifest: records['archive/points/new.enc'].manifest };
  const client = { async send() { return { IsTruncated: false, Contents: Object.keys(records).map((Key) => ({ Key })) }; } };
  const readEntry = async ({ file }: any) => records[file];
  const loadPoint = async ({ receipt }: any) => { const old = receipt.file.includes('old'); const stamp = old ? oldTime : newTime; return { manifest: { startedAt: stamp, completedAt: stamp }, entries: new Map([['component', { file: old ? 'archive/old-index' : 'archive/new-index' }]]), sources: new Map([['source', new Map([['shared', { file: 'archive/shared' }], ['unique', { file: old ? 'archive/old-object' : 'archive/new-object' }]])]]) }; };
  return { records, checkpoint, client, readEntry, loadPoint };
}
test('assesses shared objects without ever authorizing deletion', async () => {
  const f = fixture(), result = await assessRemoteRetention({ config: {}, client: f.client, commands: { ListObjectsV2Command: List }, bucket: 'synthetic', key: Buffer.alloc(32), prefix: 'archive', checkpointStore: { read: async () => f.checkpoint }, now: Date.parse('2026-12-01T12:00:00Z'), readEntry: f.readEntry, loadPoint: f.loadPoint });
  assert.deepEqual(result.eligiblePoints, ['archive/old-manifest.enc']);
  assert.ok(result.eligibleObjects.includes('archive/old-object')); assert.equal(result.eligibleObjects.includes('archive/shared'), false);
  assert.equal(result.snapshotAtomic, false); assert.equal(result.deletionAuthorized, false);
});
test('fails closed when the catalog is malformed or the checkpoint changes', async () => {
  const f = fixture(), options = { config: {}, client: f.client, commands: { ListObjectsV2Command: List }, bucket: 'synthetic', key: Buffer.alloc(32), prefix: 'archive', checkpointStore: { read: async () => f.checkpoint }, now: Date.parse('2026-12-01T12:00:00Z'), readEntry: f.readEntry, loadPoint: f.loadPoint };
  await assert.rejects(assessRemoteRetention({ ...options, client: { async send() { return { Contents: [] }; } } }), /listing/);
  let reads = 0;
  await assert.rejects(assessRemoteRetention({ ...options, checkpointStore: { async read() { return { ...f.checkpoint, version: ++reads === 1 ? 'before' : 'after' }; } } }), /changed/);
});
