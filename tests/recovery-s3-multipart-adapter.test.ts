import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
// @ts-expect-error deployment module
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';
// @ts-expect-error deployment module
import { multipartSink } from '../services/recovery/multipart-sink.mjs';
// @ts-expect-error deployment module
import { s3MultipartAdapter } from '../services/recovery/s3-multipart-adapter.mjs';

class Begin { constructor(public input: unknown) {} }
class Part { constructor(public input: unknown) {} }
class Complete { constructor(public input: unknown) {} }
class Abort { constructor(public input: unknown) {} }
const commands = { CreateMultipartUploadCommand: Begin, UploadPartCommand: Part, CompleteMultipartUploadCommand: Complete, AbortMultipartUploadCommand: Abort };

test('S3 commands send and recover an encrypted synthetic stream', async () => {
  const calls: any[] = [], pieces: Buffer[] = [];
  const client = { async send(command: any) { calls.push(command); if (command instanceof Begin) return { UploadId: 'synthetic' }; if (command instanceof Part) { pieces.push(Buffer.from((command.input as { Body: Uint8Array }).Body)); return { ETag: 'etag' }; } return {}; } };
  const adapter = s3MultipartAdapter(client, commands, { bucket: 'test-bucket', key: 'objects/synthetic.enc' });
  const key = randomBytes(32), data = Buffer.from('synthetic recovery data');
  await encryptToWritable(Readable.from([data]), multipartSink(adapter), key);
  assert.deepEqual(calls.map((call) => call.constructor.name), ['Begin', 'Part', 'Complete']);
  assert.equal(calls[1].input.ContentLength, pieces[0].length);
  assert.equal(calls[2].input.MultipartUpload.Parts[0].ETag, 'etag');
  const envelope = Buffer.concat(pieces), decipher = createDecipheriv('aes-256-gcm', key, envelope.subarray(8, 20));
  decipher.setAuthTag(envelope.subarray(-16));
  assert.deepEqual(Buffer.concat([decipher.update(envelope.subarray(20, -16)), decipher.final()]), data);
});

test('missing upload identifier fails without claiming completion', async () => {
  const calls: any[] = [];
  const client = { async send(command: any) { calls.push(command); return {}; } };
  const sink = multipartSink(s3MultipartAdapter(client, commands, { bucket: 'test-bucket', key: 'synthetic' }));
  await assert.rejects(encryptToWritable(Readable.from([Buffer.from('synthetic')]), sink, randomBytes(32)), /identifier/);
  assert.deepEqual(calls.map((call) => call.constructor.name), ['Begin']);
});
