import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Readable, Writable } from 'node:stream';
// @ts-expect-error deployment module
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';
// @ts-expect-error deployment module
import { verifyRemoteEnvelope } from '../services/recovery/verify-remote-envelope.mjs';

async function encrypted(data: Buffer, key: Buffer) {
  const pieces: Buffer[] = [];
  const result = await encryptToWritable(Readable.from([data]), new Writable({ write(chunk, _enc, callback) { pieces.push(Buffer.from(chunk)); callback(); } }), key);
  return { result, blob: Buffer.concat(pieces) };
}
test('authenticates streamed remote data with fragmented headers and tags', async () => {
  for (const data of [Buffer.alloc(0), randomBytes(2048)]) {
    const key = randomBytes(32), { result, blob } = await encrypted(data, key);
    const chunks = Array.from(blob, (byte) => Buffer.from([byte]));
    assert.deepEqual(await verifyRemoteEnvelope(Readable.from(chunks), key, result), result);
  }
});
test('rejects corruption, missing bytes, wrong key and wrong digest', async () => {
  const key = randomBytes(32), { result, blob } = await encrypted(Buffer.from('dados sintéticos'), key);
  const altered = Buffer.from(blob); altered[21] ^= 1;
  await assert.rejects(verifyRemoteEnvelope(Readable.from([altered]), key, result));
  await assert.rejects(verifyRemoteEnvelope(Readable.from([blob.subarray(0, 19)]), key, result), /Incomplete/);
  await assert.rejects(verifyRemoteEnvelope(Readable.from([blob]), randomBytes(32), result));
  await assert.rejects(verifyRemoteEnvelope(Readable.from([blob]), key, { ...result, bytes: result.bytes + 1 }), /digest mismatch/);
  await assert.rejects(verifyRemoteEnvelope(Readable.from([blob]), key, { ...result, sha256: '00'.repeat(32) }), /digest mismatch/);
});
