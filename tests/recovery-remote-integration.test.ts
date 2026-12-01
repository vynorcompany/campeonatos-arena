import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
// @ts-expect-error deployment module
import { runRemoteRecovery } from '../services/recovery/remote-recovery.mjs';

class Begin { constructor(public input: any) {} } class Part { constructor(public input: any) {} }
class Complete { constructor(public input: any) {} } class Abort { constructor(public input: any) {} }
class Get { constructor(public input: any) {} } class List { constructor(public input: any) {} }
const commands = { CreateMultipartUploadCommand: Begin, UploadPartCommand: Part, CompleteMultipartUploadCommand: Complete, AbortMultipartUploadCommand: Abort, GetObjectCommand: Get, ListObjectsV2Command: List };
function config() {
  const variables = { endpoint: 'ENDPOINT', key: 'KEY', secret: 'SECRET', bucket: 'BUCKET', prefix: 'PREFIX' };
  return { revision: 'synthetic', sources: [{ name: 'logical-database', serviceId: 'logical', variables }, { name: 'continuous-recovery', serviceId: 'pitr', variables }], snapshots: [{ name: 'application-database', kind: 'postgres' }, { name: 'uploads', kind: 'files', path: '/synthetic' }, { name: 'whatsapp-instances', kind: 'files', path: '/synthetic' }, { name: 'whatsapp-database', kind: 'postgres' }, { name: 'redis', kind: 'redis' }, { name: 'postgres-health', kind: 'postgres-status' }, { name: 'frontend-application', kind: 'application', serviceRole: 'frontend' }, { name: 'backend-application', kind: 'application', serviceRole: 'backend' }], configurationServices: ['frontend', 'postgres', 'whatsapp', 'whatsapp-postgres', 'redis', 'logical-backup', 'backend'].map((name) => ({ name, serviceId: name })) };
}
function destination() {
  const pending = new Map<string, Buffer[]>(), objects = new Map<string, Buffer>(); let next = 0;
  const client = { async send(command: any) {
    if (command instanceof Begin) { const id = String(++next); pending.set(id, []); return { UploadId: id }; }
    if (command instanceof Part) { pending.get(command.input.UploadId)!.push(Buffer.from(command.input.Body)); return { ETag: 'synthetic-etag' }; }
    if (command instanceof Complete) { objects.set(command.input.Key, Buffer.concat(pending.get(command.input.UploadId)!)); return {}; }
    if (command instanceof Abort) return {};
    if (command instanceof Get) { const value = objects.get(command.input.Key); if (!value) throw new Error('missing'); return { Body: Readable.from([value]) }; }
    throw new Error('unexpected destination command');
  } };
  return { client, commands, bucket: 'synthetic', prefix: 'test/objects', key: randomBytes(32), objects };
}
test('complete synthetic Arena point encrypts and verifies all components', async () => {
  const dest = destination(); const now = Date.now();
  const env = { ENDPOINT: 'https://example.invalid', KEY: 'synthetic-key', SECRET: 'SYNTHETIC-PRIVATE-SECRET', BUCKET: 'source', PREFIX: 'prefix/' };
  const snapshotTransport = {
    async start(command: string) { const status = { pitrTarget: 'test', systemIdentifier: 'test', lastArchivedAt: new Date(now).toISOString(), latestWriteAt: new Date(now).toISOString() }; const data = command.includes('pg_control_system') ? JSON.stringify(status) : 'synthetic-snapshot'; return spawn(process.execPath, ['-e', `process.stdout.write(${JSON.stringify(data)})`], { stdio: ['ignore', 'pipe', 'ignore'] }); },
    async readApplicationIdentity(s: any) { return { serviceRole: s.serviceRole, revision: 'a'.repeat(40), buildId: 'build', project: `.service-build/${s.serviceRole}-abc` }; },
  };
  const result = await runRemoteRecovery({ config: config(), destination: dest, commands, getServiceVariables: async () => env, createSourceClient: () => ({ async send(command: any) { if (command instanceof List) return { Contents: [{ Key: 'prefix/object', ETag: 'source-etag', Size: 9 }], IsTruncated: false }; if (command instanceof Get) return { Body: Readable.from([Buffer.from('synthetic')]) }; throw new Error('unexpected source'); }, destroy() {} }), snapshotTransport, initialBaseline: true });
  assert.equal(result.componentCount, 17); assert.equal(dest.objects.size, 20);
  for (const blob of dest.objects.values()) assert.equal(blob.includes(Buffer.from('SYNTHETIC-PRIVATE-SECRET')), false);
});
test('requires an explicit initial baseline or prior index', async () => {
  await assert.rejects(runRemoteRecovery({ config: config(), destination: {}, commands, getServiceVariables: async () => ({}), createSourceClient: () => ({}), snapshotTransport: {} }), /prior source index/);
});
