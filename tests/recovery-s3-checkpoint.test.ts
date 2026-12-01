import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
// @ts-expect-error deployment module
import { s3CheckpointStore } from '../services/recovery/s3-checkpoint-store.mjs';
class Get { constructor(public input: any) {} } class Put { constructor(public input: any) {} }
const commands = { GetObjectCommand: Get, PutObjectCommand: Put };
function fake() { let value: Buffer | null = null, etag: string | null = null; return { async send(command: any) {
  if (command instanceof Get) { if (!value) throw Object.assign(new Error('missing'), { $metadata: { httpStatusCode: 404 } }); return { ETag: etag, Body: Readable.from([value]) }; }
  if ((command.input.IfNoneMatch === '*' && value) || (command.input.IfMatch && command.input.IfMatch !== etag)) throw Object.assign(new Error('conflict'), { $metadata: { httpStatusCode: 412 } });
  value = Buffer.from(command.input.Body); etag = createHash('sha256').update(value).digest('hex'); return { ETag: etag };
} }; }
test('encrypts checkpoints and rejects stale or duplicate writes', async () => {
  const store = s3CheckpointStore({ client: fake(), commands, bucket: 'synthetic', objectKey: 'synthetic/checkpoint', key: randomBytes(32) });
  const one = { manifest: { file: 'objects/one.enc', bytes: 1, sha256: 'a'.repeat(64) } }, two = { manifest: { file: 'objects/two.enc', bytes: 2, sha256: 'b'.repeat(64) } };
  assert.equal(await store.read(), null); assert.equal(await store.compareAndSwap(null, one), true);
  const prior = await store.read(); assert.deepEqual(prior.manifest, one.manifest);
  assert.equal(await store.compareAndSwap(null, two), false); assert.equal(await store.compareAndSwap(prior.version, two), true);
  assert.equal(await store.compareAndSwap(prior.version, one), false); assert.deepEqual((await store.read()).manifest, two.manifest);
});
test('wrong keys and missing ETags cannot create trusted checkpoints', async () => {
  const client = fake(), key = randomBytes(32), good = s3CheckpointStore({ client, commands, bucket: 'synthetic', objectKey: 'synthetic/checkpoint', key });
  await good.compareAndSwap(null, { manifest: { file: 'objects/one.enc', bytes: 1, sha256: 'a'.repeat(64) } });
  const wrong = s3CheckpointStore({ client, commands, bucket: 'synthetic', objectKey: 'synthetic/checkpoint', key: randomBytes(32) });
  await assert.rejects(wrong.read());
  const bad = s3CheckpointStore({ client: { async send() { return { Body: Readable.from([]) }; } }, commands, bucket: 'synthetic', objectKey: 'synthetic/checkpoint', key });
  await assert.rejects(bad.read(), /Invalid checkpoint response/);
});
