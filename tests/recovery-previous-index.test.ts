import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Readable, Writable } from 'node:stream';
import { gzipSync } from 'node:zlib';
// @ts-expect-error deployment modules
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';
// @ts-expect-error deployment modules
import { arenaRecoveryContract } from '../services/recovery/arena-recovery-contract.mjs';
// @ts-expect-error deployment modules
import { loadPreviousRecoveryIndex, loadVerifiedRecoveryPoint } from '../services/recovery/previous-recovery-index.mjs';
class Get { constructor(public input: any) {} }
const commands = { GetObjectCommand: Get };
function config() { return { sources: [{ name: 'logical-database' }, { name: 'continuous-recovery' }], snapshots: [{ name: 'application-database', kind: 'postgres' }, { name: 'uploads', kind: 'files' }, { name: 'whatsapp-instances', kind: 'files' }, { name: 'whatsapp-database', kind: 'postgres' }, { name: 'redis', kind: 'redis' }, { name: 'postgres-health', kind: 'postgres-status' }, { name: 'frontend-application', kind: 'application', serviceRole: 'frontend' }, { name: 'backend-application', kind: 'application', serviceRole: 'backend' }], configurationServices: ['frontend', 'postgres', 'whatsapp', 'whatsapp-postgres', 'redis', 'logical-backup', 'backend'].map((name) => ({ name })) }; }
async function setup() {
  const key = randomBytes(32), objects = new Map<string, Buffer>(); let n = 0;
  async function save(value: any) { const parts: Buffer[] = [], data = Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value)); const receipt = await encryptToWritable(Readable.from([data]), new Writable({ write(chunk, _enc, cb) { parts.push(Buffer.from(chunk)); cb(); } }), key); const file = `objects/${++n}.enc`; objects.set(file, Buffer.concat(parts)); return { file, ...receipt }; }
  const c = config(), requirements = arenaRecoveryContract(c), sourceReceipts = new Map();
  for (const source of c.sources) sourceReceipts.set(source.name, await save({ version: 1, source: source.name, objects: [{ source: source.name, key: 'data/item', etag: 'etag', id: 'a'.repeat(64), file: 'objects/existing.enc', bytes: 3, sha256: 'b'.repeat(64) }] }));
  const placeholder = { file: 'objects/existing.enc', bytes: 3, sha256: 'b'.repeat(64) };
  const snapshots = requirements.map((name: string) => ({ name, ...(name.startsWith('source:') ? sourceReceipts.get(name.slice(7)) : placeholder), ...(name.includes('application') && (name.includes('frontend') || name.includes('backend')) ? { metadata: { application: { serviceRole: name.includes('frontend') ? 'frontend' : 'backend', revision: 'c'.repeat(40) } } } : {}) }));
  const manifest = { version: 1, snapshots }, receipt = await save(manifest);
  const client = { async send(command: any) { const bytes = objects.get(command.input.Key); if (!bytes) throw new Error('missing'); return { Body: Readable.from([bytes]) }; } };
  return { c, key, receipt, objects, manifest, save, client };
}
test('loads authenticated previous source indices without treating names as plaintext', async () => {
  const s = await setup(); const result = await loadPreviousRecoveryIndex({ config: s.c, client: s.client, commands, bucket: 'synthetic', key: s.key, prefix: 'objects', receipt: s.receipt });
  assert.equal(result.size, 2); assert.equal(result.get('logical-database').size, 1);
});
test('exposes the authenticated components and original keys needed for recovery', async () => {
  const s = await setup();
  const point = await loadVerifiedRecoveryPoint({ config: s.c, client: s.client, commands, bucket: 'synthetic', key: s.key, prefix: 'objects', receipt: s.receipt });
  assert.equal(point.entries.get('snapshot:application-database').file, 'objects/existing.enc');
  assert.equal([...point.sources.get('logical-database').values()][0].key, 'data/item');
  assert.equal(point.entries.size, arenaRecoveryContract(s.c).length);
});
test('loads authenticated compressed indices and rejects unknown encodings', async () => {
  const s = await setup();
  const object = { source: 'logical-database', key: 'data/item', etag: 'etag', id: 'a'.repeat(64), file: 'objects/existing.enc', bytes: 3, sha256: 'b'.repeat(64) };
  const compressed = await s.save(gzipSync(Buffer.from(JSON.stringify({ version: 1, source: 'logical-database', objects: [object] }))));
  const entry = s.manifest.snapshots.find((x: any) => x.name === 'source:logical-database');
  Object.assign(entry, compressed, { metadata: { encoding: 'gzip-json-v1' } });
  const receipt = await s.save(s.manifest);
  const point = await loadVerifiedRecoveryPoint({ config: s.c, client: s.client, commands, bucket: 'synthetic', key: s.key, prefix: 'objects', receipt });
  assert.equal(point.sources.get('logical-database').size, 1);
  entry.metadata.encoding = 'unknown';
  const bad = await s.save(s.manifest);
  await assert.rejects(loadVerifiedRecoveryPoint({ config: s.c, client: s.client, commands, bucket: 'synthetic', key: s.key, prefix: 'objects', receipt: bad }), /encoding/);
});
test('rejects a compressed source index that exceeds the decoded size limit', async () => {
  const s = await setup();
  const oversized = { version: 1, source: 'logical-database', objects: [{ source: 'logical-database', key: 'x'.repeat(20000), etag: 'etag', id: 'a'.repeat(64), file: 'objects/existing.enc', bytes: 3, sha256: 'b'.repeat(64) }] };
  const compressed = await s.save(gzipSync(Buffer.from(JSON.stringify(oversized))));
  Object.assign(s.manifest.snapshots.find((x: any) => x.name === 'source:logical-database'), compressed, { metadata: { encoding: 'gzip-json-v1' } });
  const receipt = await s.save(s.manifest);
  await assert.rejects(loadVerifiedRecoveryPoint({ config: s.c, client: s.client, commands, bucket: 'synthetic', key: s.key, prefix: 'objects', receipt, maxIndexBytes: 8192 }));
});
test('rejects corrupt, incomplete or inconsistent previous points', async () => {
  const s = await setup(), damaged = Buffer.from(s.objects.get(s.receipt.file)!); damaged[22] ^= 1; s.objects.set(s.receipt.file, damaged);
  await assert.rejects(loadPreviousRecoveryIndex({ config: s.c, client: s.client, commands, bucket: 'synthetic', key: s.key, prefix: 'objects', receipt: s.receipt }));
  const missing = await setup(); missing.manifest.snapshots.pop(); const missingReceipt = await missing.save(missing.manifest);
  await assert.rejects(loadPreviousRecoveryIndex({ config: missing.c, client: missing.client, commands, bucket: 'synthetic', key: missing.key, prefix: 'objects', receipt: missingReceipt }), /manifest|incomplete/);
  const changed = await setup(); changed.manifest.snapshots.find((x: any) => x.name === 'snapshot:backend-application').metadata.application.revision = 'd'.repeat(40); const changedReceipt = await changed.save(changed.manifest);
  await assert.rejects(loadPreviousRecoveryIndex({ config: changed.c, client: changed.client, commands, bucket: 'synthetic', key: changed.key, prefix: 'objects', receipt: changedReceipt }), /identities/);
});
test('rejects missing original keys and duplicate source keys', async () => {
  for (const objects of [
    [{ source: 'logical-database', etag: 'e', id: 'a'.repeat(64), file: 'objects/existing.enc', bytes: 3, sha256: 'b'.repeat(64) }],
    [{ source: 'logical-database', key: 'same', etag: 'e', id: 'a'.repeat(64), file: 'objects/existing.enc', bytes: 3, sha256: 'b'.repeat(64) }, { source: 'logical-database', key: 'same', etag: 'f', id: 'c'.repeat(64), file: 'objects/existing.enc', bytes: 3, sha256: 'b'.repeat(64) }],
  ]) {
    const s = await setup();
    const sourceReceipt = await s.save({ version: 1, source: 'logical-database', objects });
    Object.assign(s.manifest.snapshots.find((x: any) => x.name === 'source:logical-database'), sourceReceipt);
    const receipt = await s.save(s.manifest);
    await assert.rejects(loadPreviousRecoveryIndex({ config: s.c, client: s.client, commands, bucket: 'synthetic', key: s.key, prefix: 'objects', receipt }), /source entry/);
  }
});
test('rejects an empty essential source index', async () => {
  const s = await setup(), empty = await s.save({ version: 1, source: 'continuous-recovery', objects: [] });
  Object.assign(s.manifest.snapshots.find((x: any) => x.name === 'source:continuous-recovery'), empty);
  const receipt = await s.save(s.manifest);
  await assert.rejects(loadVerifiedRecoveryPoint({ config: s.c, client: s.client, commands, bucket: 'synthetic', key: s.key, prefix: 'objects', receipt }), /source index/);
});
