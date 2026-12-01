import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { gunzipSync } from 'node:zlib';
// @ts-expect-error deployment module
import { createVerifiedArenaPoint } from '../services/recovery/verified-arena-point.mjs';

function config() { return {
  revision: 'synthetic', sources: [{ name: 'logical-database' }, { name: 'continuous-recovery' }],
  snapshots: [{ name: 'application-database', kind: 'postgres' }, { name: 'uploads', kind: 'files' }, { name: 'whatsapp-instances', kind: 'files' }, { name: 'whatsapp-database', kind: 'postgres' }, { name: 'redis', kind: 'redis' }, { name: 'postgres-health', kind: 'postgres-status' }, { name: 'frontend-application', kind: 'application', serviceRole: 'frontend' }, { name: 'backend-application', kind: 'application', serviceRole: 'backend' }],
  configurationServices: ['frontend', 'postgres', 'whatsapp', 'whatsapp-postgres', 'redis', 'logical-backup', 'backend'].map((name) => ({ name })),
}; }
test('wires every configured source, snapshot and configuration into the point', async () => {
  const invoked: string[] = [];
  const result = await createVerifiedArenaPoint({ config: config(), destination: {}, captureSource: async (s: any) => { invoked.push('source:' + s.name); return []; }, openSnapshot: async (s: any) => { invoked.push('snapshot:' + s.name); return { stream: Readable.from(['synthetic']), ...(s.kind === 'application' ? { application: { serviceRole: s.serviceRole, revision: 'a'.repeat(40) } } : {}), ...(s.kind === 'postgres-status' ? { postgresStatus: { systemIdentifier: 'synthetic' } } : {}) }; }, readConfiguration: async (s: any) => { invoked.push('configuration:' + s.name); return { synthetic: true }; }, createPoint: async ({ required, components, validateSnapshots }: any) => { assert.equal(required.length, 17); assert.equal(components.length, 17); const snapshots = []; for (const c of components) { const stream = await c.open(); for await (const _chunk of stream) { /* consume */ } snapshots.push({ name: c.name, metadata: c.metadata ? await c.metadata() : undefined }); } validateSnapshots(snapshots); return { verified: true }; } });
  assert.equal(result.verified, true); assert.equal(invoked.length, 17); assert.equal(new Set(invoked).size, 17);
});
test('missing data contract fails before invoking any provider', async () => {
  const c = config(); c.sources.pop(); let invoked = false;
  await assert.rejects(createVerifiedArenaPoint({ config: c, destination: {}, captureSource: async () => { invoked = true; return []; }, openSnapshot: async () => Readable.from([]), readConfiguration: async () => ({}), createPoint: async () => ({}) }), /missing/);
  assert.equal(invoked, false);
});
test('provider failure stops the point without returning success', async () => {
  await assert.rejects(createVerifiedArenaPoint({ config: config(), destination: {}, captureSource: async () => { throw new Error('source unavailable'); }, openSnapshot: async () => Readable.from([]), readConfiguration: async () => ({}), createPoint: async ({ components }: any) => { await components[0].open(); return { verified: true }; } }), /source unavailable/);
});
test('streams a compressed source index without changing keys or object order', async () => {
  const objects = [{ key: 'a/á', bytes: 2 }, { key: 'b/"quoted"', bytes: 3 }];
  await createVerifiedArenaPoint({ config: config(), destination: {}, captureSource: async () => objects, openSnapshot: async () => Readable.from([]), readConfiguration: async () => ({}), createPoint: async ({ components }: any) => {
    const source = components.find((x: any) => x.name === 'source:logical-database');
    const chunks: Buffer[] = []; for await (const chunk of await source.open()) chunks.push(Buffer.from(chunk));
    assert.deepEqual(JSON.parse(gunzipSync(Buffer.concat(chunks)).toString()), { version: 1, source: 'logical-database', objects });
    assert.deepEqual(await source.metadata(), { encoding: 'gzip-json-v1' });
    return {};
  } });
});
test('reports invalid streamed source entries instead of hanging', async () => {
  await assert.rejects(createVerifiedArenaPoint({ config: config(), destination: {}, captureSource: async () => [undefined], openSnapshot: async () => Readable.from([]), readConfiguration: async () => ({}), createPoint: async ({ components }: any) => {
    const stream = await components[0].open();
    for await (const _chunk of stream) { /* consume */ }
    return {};
  } }), /Invalid source index entry/);
});
test('rejects frontend and backend captured at different revisions before manifest', async () => {
  await assert.rejects(createVerifiedArenaPoint({ config: config(), destination: {}, captureSource: async () => [], openSnapshot: async (s: any) => ({ stream: Readable.from(['synthetic']), ...(s.kind === 'application' ? { application: { serviceRole: s.serviceRole, revision: (s.serviceRole === 'frontend' ? 'a' : 'b').repeat(40) } } : {}), ...(s.kind === 'postgres-status' ? { postgresStatus: { systemIdentifier: 'synthetic' } } : {}) }), readConfiguration: async () => ({ synthetic: true }), createPoint: async ({ components, validateSnapshots }: any) => { const snapshots = []; for (const c of components) { const stream = await c.open(); for await (const _chunk of stream) { /* consume */ } snapshots.push({ name: c.name, metadata: c.metadata ? await c.metadata() : undefined }); } validateSnapshots(snapshots); return { verified: true }; } }), /revisions do not match/);
});
