import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { Readable, Writable } from 'node:stream';
// @ts-expect-error deployment module
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';

test('streams an authenticated ARECOV01 envelope including empty data', async () => {
  for (const data of [Buffer.from('dados sintéticos'), Buffer.alloc(0)]) {
    const key = randomBytes(32), chunks: Buffer[] = [];
    const sink = new Writable({ write(chunk, _encoding, callback) { chunks.push(Buffer.from(chunk)); callback(); } });
    const result = await encryptToWritable(Readable.from([data.subarray(0, 4), data.subarray(4)]), sink, key);
    const envelope = Buffer.concat(chunks);
    assert.equal(envelope.subarray(0, 8).toString(), 'ARECOV01');
    const decipher = createDecipheriv('aes-256-gcm', key, envelope.subarray(8, 20));
    decipher.setAuthTag(envelope.subarray(envelope.length - 16));
    assert.deepEqual(Buffer.concat([decipher.update(envelope.subarray(20, -16)), decipher.final()]), data);
    assert.deepEqual(result, { bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
  }
});

test('never reports success when the source or destination fails', async () => {
  const key = randomBytes(32);
  async function* brokenSource() { yield Buffer.from('partial'); throw new Error('source failure'); }
  await assert.rejects(encryptToWritable(Readable.from(brokenSource()), new Writable({ write(_chunk, _enc, cb) { cb(); } }), key), /source failure/);
  await assert.rejects(encryptToWritable(Readable.from([Buffer.from('data')]), new Writable({ write(_chunk, _enc, cb) { cb(new Error('destination failure')); } }), key), /destination failure/);
  await assert.rejects(encryptToWritable(Readable.from([]), new Writable({ write(_chunk, _enc, cb) { cb(); } }), Buffer.alloc(31)), /32 bytes/);
});
