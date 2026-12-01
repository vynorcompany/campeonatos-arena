import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Readable, Writable } from 'node:stream';
// @ts-expect-error deployment module
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';
// @ts-expect-error deployment module
import { restoreRemoteObject } from '../services/recovery/restore-remote-object.mjs';

class GetObjectCommand { input: any; constructor(input: any) { this.input = input; } }
async function fixture() {
  const encryptionKey = randomBytes(32), original = randomBytes(16384), chunks: Buffer[] = [];
  const receipt = await encryptToWritable(Readable.from([original]), new Writable({ write(chunk, _encoding, cb) { chunks.push(Buffer.from(chunk)); cb(); } }), encryptionKey);
  return { encryptionKey, original, receipt, blob: Buffer.concat(chunks) };
}
test('authenticates first, pins second read and restores to the isolated sink', async () => {
  const { encryptionKey, original, receipt, blob } = await fixture();
  const calls: any[] = [], restored: Buffer[] = [];
  const client = { async send(command: GetObjectCommand) { calls.push(command.input); return { ETag: 'stable', Body: Readable.from([blob]) }; } };
  const result = await restoreRemoteObject({ client, commands: { GetObjectCommand }, bucket: 'b', key: 'k', receipt, encryptionKey, openIsolatedSink: () => new Writable({ write(chunk, _encoding, cb) { restored.push(Buffer.from(chunk)); cb(); } }) });
  assert.deepEqual(Buffer.concat(restored), original);
  assert.equal(calls[1].IfMatch, 'stable');
  assert.equal(result.bytes, original.length);
});
test('never opens a sink for invalid initial ciphertext or changed identity', async () => {
  const { encryptionKey, receipt, blob } = await fixture();
  let calls = 0, opened = 0;
  const bad = Buffer.from(blob); bad[25] ^= 1;
  const args = { commands: { GetObjectCommand }, bucket: 'b', key: 'k', receipt, encryptionKey, openIsolatedSink: () => { opened++; return new Writable({ write(_c, _e, cb) { cb(); } }); } };
  await assert.rejects(restoreRemoteObject({ ...args, client: { async send() { return { ETag: 'stable', Body: Readable.from([bad]) }; } } }));
  await assert.rejects(restoreRemoteObject({ ...args, client: { async send() { return { ETag: ++calls === 1 ? 'first' : 'second', Body: Readable.from([blob]) }; } } }), /changed/);
  assert.equal(opened, 0);
});
test('fails the restore if the second ciphertext is corrupted', async () => {
  const { encryptionKey, receipt, blob } = await fixture();
  const bad = Buffer.from(blob); bad[25] ^= 1; let calls = 0;
  await assert.rejects(restoreRemoteObject({ client: { async send() { return { ETag: 'stable', Body: Readable.from([++calls === 1 ? blob : bad]) }; } }, commands: { GetObjectCommand }, bucket: 'b', key: 'k', receipt, encryptionKey, openIsolatedSink: () => new Writable({ write(_c, _e, cb) { cb(); } }) }));
});
