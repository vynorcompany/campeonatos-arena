import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Readable, Writable } from 'node:stream';
// @ts-expect-error deployment modules
import { appendRecoveryCatalog, readRecoveryCatalogEntry } from '../services/recovery/recovery-point-catalog.mjs';
// @ts-expect-error deployment modules
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';
class Get { constructor(public input: any) {} }
test('stores an authenticated, discoverable point record', async () => {
  const key = randomBytes(32), pieces: Buffer[] = [], point = { manifest: { file: 'archive/object.enc', bytes: 5, sha256: 'a'.repeat(64) }, startedAt: '2026-12-01T12:00:00Z', completedAt: '2026-12-01T12:01:00Z', componentCount: 17 };
  const result = await appendRecoveryCatalog({ destination: { prefix: 'archive', key }, point, upload: async (input: any, destination: any) => { assert.equal(destination.prefix, 'archive/points'); const receipt = await encryptToWritable(input, new Writable({ write(chunk, _e, cb) { pieces.push(Buffer.from(chunk)); cb(); } }), key); return { file: 'archive/points/example.enc', ...receipt }; } });
  const ciphertext = Buffer.concat(pieces), client = { async send() { return { Body: Readable.from([ciphertext]) }; } };
  const recovered = await readRecoveryCatalogEntry({ client, commands: { GetObjectCommand: Get }, bucket: 'synthetic', key, prefix: 'archive', file: result.file });
  assert.equal(recovered.manifest.file, point.manifest.file); assert.equal(recovered.componentCount, 17);
  ciphertext[22] ^= 1;
  await assert.rejects(readRecoveryCatalogEntry({ client, commands: { GetObjectCommand: Get }, bucket: 'synthetic', key, prefix: 'archive', file: result.file }));
});
