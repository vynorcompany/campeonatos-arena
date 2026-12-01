import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, createDecipheriv } from 'node:crypto';
import { Readable } from 'node:stream';
// @ts-expect-error deployment module
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';
// @ts-expect-error deployment module
import { multipartSink } from '../services/recovery/multipart-sink.mjs';

test('multipart destination receives a restorable authenticated envelope', async () => {
  const pieces: Buffer[] = []; let completed = false, aborted = false;
  const adapter = {
    async begin() { return 'synthetic'; },
    async put(_id: string, n: number, data: Buffer) { assert.equal(n, pieces.length + 1); pieces.push(Buffer.from(data)); return `etag-${n}`; },
    async finish(_id: string, entries: unknown[]) { assert.equal(entries.length, 2); completed = true; },
    async abort() { aborted = true; },
  };
  const data = randomBytes(5 * 1024 * 1024 + 1024), key = randomBytes(32);
  const result = await encryptToWritable(Readable.from([data]), multipartSink(adapter, { partSize: 5 * 1024 * 1024 }), key);
  assert.equal(result.bytes, data.length); assert.equal(completed, true); assert.equal(aborted, false);
  const envelope = Buffer.concat(pieces), decrypt = createDecipheriv('aes-256-gcm', key, envelope.subarray(8, 20));
  decrypt.setAuthTag(envelope.subarray(-16));
  assert.deepEqual(Buffer.concat([decrypt.update(envelope.subarray(20, -16)), decrypt.final()]), data);
});

test('preserves fragmented input across multipart boundaries', async () => {
  const parts: Buffer[] = [], chunk = Buffer.alloc(8192, 0x6b), key = randomBytes(32);
  const adapter = { async begin() { return 'synthetic'; }, async put(_id: string, _n: number, data: Buffer) { parts.push(Buffer.from(data)); return 'etag'; }, async finish() {}, async abort() {} };
  async function* fragmented() { for (let i = 0; i < 700; i++) yield chunk; }
  const result = await encryptToWritable(Readable.from(fragmented()), multipartSink(adapter, { partSize: 5 * 1024 * 1024 }), key);
  assert.equal(result.bytes, 700 * chunk.length); assert.equal(parts.length, 2);
  const envelope = Buffer.concat(parts), decipher = createDecipheriv('aes-256-gcm', key, envelope.subarray(8, 20));
  decipher.setAuthTag(envelope.subarray(-16));
  assert.deepEqual(Buffer.concat([decipher.update(envelope.subarray(20, -16)), decipher.final()]), Buffer.alloc(700 * chunk.length, 0x6b));
});

test('part failure aborts the incomplete upload and prevents commit', async () => {
  let aborted = false, completed = false;
  const sink = multipartSink({ async begin() { return 'synthetic'; }, async put() { throw new Error('upload failed'); }, async finish() { completed = true; }, async abort() { aborted = true; } });
  await assert.rejects(encryptToWritable(Readable.from([Buffer.from('synthetic')]), sink, randomBytes(32)), /upload failed/);
  assert.equal(aborted, true); assert.equal(completed, false);
});

test('source failure aborts without making an object visible', async () => {
  let aborted = false, completed = false;
  const sink = multipartSink({ async begin() { return 'synthetic'; }, async put() { return 'etag'; }, async finish() { completed = true; }, async abort() { aborted = true; } });
  async function* bad() { yield Buffer.from('partial'); throw new Error('source failed'); }
  await assert.rejects(encryptToWritable(Readable.from(bad()), sink, randomBytes(32)), /source failed/);
  assert.equal(aborted, true); assert.equal(completed, false);
});

test('completion failure is reported and cannot publish a successful receipt', async () => {
  let aborted = false;
  const sink = multipartSink({ async begin() { return 'synthetic'; }, async put() { return 'etag'; }, async finish() { throw new Error('completion failed'); }, async abort() { aborted = true; } });
  await assert.rejects(encryptToWritable(Readable.from([Buffer.from('synthetic')]), sink, randomBytes(32)), /completion failed/);
  assert.equal(aborted, true);
});

test('exceeding part limit fails closed', async () => {
  let aborted = false, completed = false;
  const sink = multipartSink({ async begin() { return 'synthetic'; }, async put() { return 'etag'; }, async finish() { completed = true; }, async abort() { aborted = true; } }, { partSize: 5 * 1024 * 1024, maxParts: 1 });
  await assert.rejects(encryptToWritable(Readable.from([Buffer.alloc(5 * 1024 * 1024 + 1)]), sink, randomBytes(32)), /part limit/);
  assert.equal(aborted, true); assert.equal(completed, false);
});
