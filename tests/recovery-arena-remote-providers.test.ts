import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
// @ts-expect-error deployment module
import { arenaRemoteProviders } from '../services/recovery/arena-remote-providers.mjs';
class List { constructor(public input: any) {} }
class Get { constructor(public input: any) {} }
const commands = { ListObjectsV2Command: List, GetObjectCommand: Get };
const source = { name: 'synthetic', serviceId: 'source-service', variables: { endpoint: 'ENDPOINT', region: 'REGION', key: 'KEY', secret: 'SECRET', bucket: 'BUCKET', prefix: 'PREFIX' } };
const env = { ENDPOINT: 'https://example.invalid', REGION: 'auto', KEY: 'synthetic-key', SECRET: 'synthetic-secret', BUCKET: 'synthetic-bucket', PREFIX: 'synthetic/' };
test('reads source settings privately and closes the source client', async () => {
  let destroyed = false, options: any;
  const destination = { client: { async send() { throw new Error('unexpected'); } }, bucket: 'destination', key: randomBytes(32) };
  const providers = arenaRemoteProviders({ destination, commands, getServiceVariables: async () => env, createSourceClient: (o: any) => { options = o; return { async send(command: any) { assert.equal(command.input.Prefix, 'synthetic/'); return { Contents: [], IsTruncated: false }; }, destroy() { destroyed = true; } }; }, snapshotTransport: {} });
  assert.deepEqual(await providers.captureSource(source), []); assert.equal(destroyed, true); assert.equal(options.credentials.accessKeyId, 'synthetic-key');
});
test('missing source credentials fail before client creation', async () => {
  let created = false;
  const providers = arenaRemoteProviders({ destination: { client: {}, bucket: 'destination', key: randomBytes(32) }, commands, getServiceVariables: async () => ({ ...env, SECRET: '' }), createSourceClient: () => { created = true; return {}; }, snapshotTransport: {} });
  await assert.rejects(providers.captureSource(source), /incomplete/); assert.equal(created, false);
});
test('rejects an empty essential source instead of creating a complete point', async () => {
  let destroyed = false;
  const providers = arenaRemoteProviders({ destination: { client: {}, bucket: 'destination', key: randomBytes(32) }, commands, getServiceVariables: async () => env, createSourceClient: () => ({ async send() { return { Contents: [], IsTruncated: false }; }, destroy() { destroyed = true; } }), snapshotTransport: {} });
  await assert.rejects(providers.captureSource({ ...source, name: 'logical-database' }), /source is empty/);
  await assert.rejects(providers.captureSource({ ...source, name: 'continuous-recovery' }), /source is empty/);
  assert.equal(destroyed, true);
});
