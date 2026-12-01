import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Readable, Writable } from 'node:stream';
// @ts-expect-error deployment modules
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';
// @ts-expect-error deployment modules
import { arenaRemoteProviders } from '../services/recovery/arena-remote-providers.mjs';
// @ts-expect-error deployment modules
import { createVerifiedRecoveryPoint } from '../services/recovery/verified-recovery-point.mjs';
class Get { constructor(public input: any) {} }
async function fixture() {
  const key = randomBytes(32), pieces: Buffer[] = [], data = Buffer.from('synthetic application');
  const receipt = await encryptToWritable(Readable.from([data]), new Writable({ write(chunk, _e, cb) { pieces.push(Buffer.from(chunk)); cb(); } }), key);
  const blob = Buffer.concat(pieces), application = { serviceRole: 'frontend', revision: 'a'.repeat(40), buildId: 'build', project: '.service-build/frontend-abc' };
  const prior = { file: 'archive/object.enc', ...receipt, metadata: { application } }, snapshot = { name: 'frontend-application', kind: 'application', serviceRole: 'frontend' };
  let identity = { ...application }, reads = 0;
  const providers = arenaRemoteProviders({ destination: { client: { async send() { reads++; return { Body: Readable.from([blob]) }; } }, bucket: 'b', key }, commands: { GetObjectCommand: Get }, getServiceVariables: async () => ({}), createSourceClient: () => ({}), snapshotTransport: { async readApplicationIdentity() { return identity; } }, previousSnapshots: new Map([['snapshot:frontend-application', prior]]) });
  return { providers, snapshot, prior, blob, key, setIdentity: (v: any) => { identity = v; }, reads: () => reads };
}
test('reuses an unchanged application only after authenticating remote bytes', async () => {
  const f = await fixture(), result = await f.providers.reuseSnapshot(f.snapshot);
  assert.equal(result.receipt.file, f.prior.file); assert.equal(f.reads(), 1);
  let uploads = 0;
  await createVerifiedRecoveryPoint({ required: ['app'], components: [{ name: 'app', open: () => { throw Error('unneeded upload'); }, reuse: async () => result }], destination: {}, revision: 'synthetic', upload: async () => { uploads++; return { file: 'archive/manifest', bytes: 0, sha256: 'a'.repeat(64) }; } });
  assert.equal(uploads, 1); // only the new manifest
});
test('a different application identity triggers a fresh capture', async () => {
  const f = await fixture(); f.setIdentity({ ...f.prior.metadata.application, buildId: 'newbuild' });
  assert.equal(await f.providers.reuseSnapshot(f.snapshot), null); assert.equal(f.reads(), 0);
});
test('refuses reuse if the stored application is corrupt', async () => {
  const f = await fixture(); let calls = 0;
  const providers = arenaRemoteProviders({ destination: { client: { async send() { return { Body: Readable.from([Buffer.from('bad')]) }; } }, bucket: 'b', key: randomBytes(32) }, commands: { GetObjectCommand: Get }, getServiceVariables: async () => ({}), createSourceClient: () => ({}), snapshotTransport: { async readApplicationIdentity() { calls++; return f.prior.metadata.application; } }, previousSnapshots: new Map([['snapshot:frontend-application', f.prior]]) });
  await assert.rejects(providers.reuseSnapshot(f.snapshot)); assert.equal(calls, 1);
});
test('refuses reuse if the application changes during verification', async () => {
  const f = await fixture(); let calls = 0;
  const providers = arenaRemoteProviders({ destination: { client: { async send() { return { Body: Readable.from([f.blob]) }; } }, bucket: 'b', key: f.key }, commands: { GetObjectCommand: Get }, getServiceVariables: async () => ({}), createSourceClient: () => ({}), snapshotTransport: { async readApplicationIdentity() { return ++calls === 1 ? f.prior.metadata.application : { ...f.prior.metadata.application, buildId: 'newbuild' }; } }, previousSnapshots: new Map([['snapshot:frontend-application', f.prior]]) });
  await assert.rejects(providers.reuseSnapshot(f.snapshot), /changed/);
});
