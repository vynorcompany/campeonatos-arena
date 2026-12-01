import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
// @ts-expect-error deployment module
import { openSnapshotStream } from '../services/recovery/snapshot-stream-provider.mjs';

function child(data: string, exit = 0) { return spawn(process.execPath, ['-e', `process.stdout.write(${JSON.stringify(data)});process.exitCode=${exit}`], { stdio: ['ignore', 'pipe', 'ignore'] }); }
async function consume(stream: AsyncIterable<Buffer>) { const out = []; for await (const chunk of stream) out.push(Buffer.from(chunk)); return Buffer.concat(out).toString(); }
const snapshot = { name: 'frontend-application', kind: 'application', serviceRole: 'frontend' };
const identity = { serviceRole: 'frontend', revision: 'a'.repeat(40), buildId: 'build', project: '.service-build/frontend-abc' };

test('database snapshot uses the existing read-only pg_dump command', async () => {
  let command = '';
  const result = await openSnapshotStream({ kind: 'postgres' }, { start: async (cmd: string) => { command = cmd; return child('synthetic dump'); } });
  assert.match(command, /pg_dump/); assert.equal(await consume(result.stream), 'synthetic dump');
});
test('application identity is checked before and after streaming', async () => {
  let calls = 0;
  const result = await openSnapshotStream(snapshot, { start: async () => child('synthetic build'), readApplicationIdentity: async () => { calls++; return identity; } });
  assert.equal(await consume(result.stream), 'synthetic build'); assert.equal(calls, 2); assert.deepEqual(result.application, identity);
  calls = 0;
  const changed = await openSnapshotStream(snapshot, { start: async () => child('synthetic build'), readApplicationIdentity: async () => ({ ...identity, buildId: ++calls === 1 ? 'build' : 'other' }) });
  await assert.rejects(consume(changed.stream), /changed/);
});
test('database archive lag is rejected before a status snapshot is returned', async () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  const status = { pitrTarget: 'synthetic', systemIdentifier: 'synthetic', lastArchivedAt: '2026-12-01T11:00:00Z', latestWriteAt: '2026-12-01T11:30:00Z' };
  await assert.rejects(openSnapshotStream({ kind: 'postgres-status' }, { now: () => now, start: async () => child(JSON.stringify(status)) }), /not current/);
});
