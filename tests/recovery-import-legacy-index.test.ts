import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Readable, Writable } from 'node:stream';
// @ts-expect-error deployment module
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';
// @ts-expect-error deployment module
import { importLegacyIndex } from '../services/recovery/import-legacy-index.mjs';
function config() { return { sources: [{ name: 'logical-database' }, { name: 'continuous-recovery' }], snapshots: [{ name: 'application-database', kind: 'postgres' }, { name: 'uploads', kind: 'files' }, { name: 'whatsapp-instances', kind: 'files' }, { name: 'whatsapp-database', kind: 'postgres' }, { name: 'redis', kind: 'redis' }, { name: 'postgres-health', kind: 'postgres-status' }, { name: 'frontend-application', kind: 'application', serviceRole: 'frontend' }, { name: 'backend-application', kind: 'application', serviceRole: 'backend' }], configurationServices: ['frontend', 'postgres', 'whatsapp', 'whatsapp-postgres', 'redis', 'logical-backup', 'backend'].map((name) => ({ name })) }; }
function legacy() { const c = config(); const applications: any = {}; const snapshots: any[] = c.snapshots.map((s) => { if (s.kind !== 'application') return { name: s.name, kind: s.kind }; const application = { serviceRole: s.serviceRole, revision: 'a'.repeat(40), buildId: 'synthetic', project: `.service-build/${s.serviceRole}-abc` }; applications[s.name] = application; return { name: s.name, kind: s.kind, serviceRole: s.serviceRole, application }; }); snapshots.push(...c.configurationServices.map((s) => ({ name: s.name, kind: 'configuration' }))); return { completedAt: '2026-12-01T00:00:00Z', applications, snapshots, objects: [{ source: 'logical-database', key: 'synthetic', etag: 'synthetic', file: `objects/${'a'.repeat(64)}.enc`, bytes: 1, sha256: 'b'.repeat(64) }] }; }
async function seal(value: any, key: Buffer) { const parts: Buffer[] = []; await encryptToWritable(Readable.from([Buffer.from(JSON.stringify(value))]), new Writable({ write(chunk, _enc, cb) { parts.push(Buffer.from(chunk)); cb(); } }), key); return Buffer.concat(parts); }
test('imports authenticated legacy receipts without trusting remote availability', async () => {
  const key = randomBytes(32), result = importLegacyIndex({ envelope: await seal(legacy(), key), key, config: config() });
  assert.equal(result.sources.get('logical-database').size, 1); assert.equal(result.sources.get('continuous-recovery').size, 0);
  assert.match(result.sources.get('logical-database').get('a'.repeat(64)).file, /^archive\/objects\//);
});
test('rejects corruption, missing components and unsafe object paths', async () => {
  const key = randomBytes(32), blob = await seal(legacy(), key); blob[30] ^= 1;
  assert.throws(() => importLegacyIndex({ envelope: blob, key, config: config() }));
  const missing = legacy(); missing.snapshots = missing.snapshots.filter((s: any) => s.name !== 'uploads');
  const missingBlob = await seal(missing, key); assert.throws(() => importLegacyIndex({ envelope: missingBlob, key, config: config() }), /missing/);
  const unsafe = legacy(); unsafe.objects[0].file = 'objects/../unsafe';
  const unsafeBlob = await seal(unsafe, key); assert.throws(() => importLegacyIndex({ envelope: unsafeBlob, key, config: config() }), /Invalid/);
});
