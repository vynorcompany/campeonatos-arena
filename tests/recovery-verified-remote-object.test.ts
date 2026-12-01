import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
// @ts-expect-error deployment module
import { uploadVerifiedObject } from '../services/recovery/verified-remote-object.mjs';

class Begin { constructor(public input: any) {} }
class Part { constructor(public input: any) {} }
class Complete { constructor(public input: any) {} }
class Abort { constructor(public input: any) {} }
class Get { constructor(public input: any) {} }
const commands = { CreateMultipartUploadCommand: Begin, UploadPartCommand: Part, CompleteMultipartUploadCommand: Complete, AbortMultipartUploadCommand: Abort, GetObjectCommand: Get };

function fakeS3({ corrupt = false, failRead = false } = {}) {
  const parts: Buffer[] = [], calls: any[] = [];
  return { calls, async send(command: any) {
    calls.push(command);
    if (command instanceof Begin) return { UploadId: 'synthetic-upload' };
    if (command instanceof Part) { parts.push(Buffer.from(command.input.Body)); return { ETag: `etag-${parts.length}` }; }
    if (command instanceof Complete) return {};
    if (command instanceof Get) {
      if (failRead) throw new Error('read failed');
      const object = Buffer.concat(parts);
      if (corrupt) object[20] ^= 1;
      return { Body: Readable.from([object.subarray(0, 13), object.subarray(13)]) };
    }
    return {};
  } };
}
test('returns a receipt only after encrypted object is read and authenticated', async () => {
  const client = fakeS3(), data = randomBytes(1000);
  const receipt = await uploadVerifiedObject(Readable.from([data]), { client, commands, bucket: 'synthetic', prefix: 'recovery/objects', key: randomBytes(32) });
  assert.match(receipt.file, /^recovery\/objects\/[0-9a-f-]+\.enc$/);
  assert.equal(receipt.bytes, data.length);
  assert.deepEqual(client.calls.map((c: any) => c.constructor.name), ['Begin', 'Part', 'Complete', 'Get']);
  assert.equal(client.calls[3].input.Key, receipt.file);
});
test('corrupt remote bytes or a failed read cannot produce a receipt', async () => {
  for (const options of [{ corrupt: true }, { failRead: true }]) {
    const client = fakeS3(options);
    await assert.rejects(uploadVerifiedObject(Readable.from([Buffer.from('synthetic')]), { client, commands, bucket: 'synthetic', prefix: 'objects', key: randomBytes(32) }));
    assert.equal(client.calls.some((call: any) => call instanceof Abort), false);
  }
});
