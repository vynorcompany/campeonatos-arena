import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
// @ts-expect-error deployment module
import { captureVerifiedSource } from '../services/recovery/verified-source.mjs';

class List { constructor(public input: any) {} }
class Get { constructor(public input: any) {} }
const commands = { ListObjectsV2Command: List, GetObjectCommand: Get };
const data = Buffer.from('synthetic');
const sha256 = createHash('sha256').update(data).digest('hex');
function client() { return { calls: [] as any[], async send(command: any) { this.calls.push(command); if (command instanceof List) return command.input.ContinuationToken ? { Contents: [{ Key: 'prefix/b', ETag: 'two', Size: data.length }], IsTruncated: false } : { Contents: [{ Key: 'prefix/a', ETag: 'one', Size: data.length }], IsTruncated: true, NextContinuationToken: 'page-2' }; return { Body: Readable.from([data]) }; } }; }
async function upload(input: AsyncIterable<Buffer>) { const chunks = []; for await (const chunk of input) chunks.push(chunk); const bytes = Buffer.concat(chunks).length; return { file: `objects/${bytes}.enc`, bytes, sha256 }; }

test('copies every listed object with conditional reads across pages', async () => {
  const c = client(), progress: any[] = [];
  const result = await captureVerifiedSource({ client: c, commands, bucket: 'synthetic', prefix: 'prefix/', sourceName: 'source', destination: {}, previous: new Map(), verifyPrevious: async () => false, upload, onProgress: (x: any) => progress.push(x) });
  assert.equal(result.length, 2); assert.deepEqual(result.map((x: any) => x.key), ['prefix/a', 'prefix/b']);
  assert.deepEqual(c.calls.filter((x: any) => x instanceof Get).map((x: any) => x.input.IfMatch), ['one', 'two']);
  assert.deepEqual(progress, [{ source: 'source', objects: 1 }, { source: 'source', objects: 2 }]);
});
test('reuses only prior objects independently confirmed at the destination', async () => {
  const c = client(); const id = createHash('sha256').update('synthetic\0prefix/a\0one').digest('hex');
  const previous = new Map([[id, { file: 'objects/prior.enc', bytes: data.length, sha256 }]]);
  const result = await captureVerifiedSource({ client: c, commands, bucket: 'synthetic', prefix: 'prefix/', sourceName: 'source', destination: {}, previous, verifyPrevious: async () => true, upload });
  assert.equal(result[0].file, 'objects/prior.enc'); assert.equal(c.calls.filter((x: any) => x instanceof Get).length, 1);
});
test('rejects size mismatches, duplicate keys and invalid pagination', async () => {
  const wrongSize = client(); await assert.rejects(captureVerifiedSource({ client: wrongSize, commands, bucket: 'synthetic', prefix: 'prefix/', sourceName: 'source', destination: {}, previous: new Map(), verifyPrevious: async () => false, upload: async () => ({ file: 'x', bytes: 1, sha256 }) }), /verification failed/);
  for (const page of [{ Contents: [{ Key: 'prefix/a', ETag: 'one', Size: 0 }, { Key: 'prefix/a', ETag: 'one', Size: 0 }], IsTruncated: false }, { IsTruncated: true }, { Contents: [] }, { Contents: [], IsTruncated: false, NextContinuationToken: 'unexpected' }]) {
    const c = { async send(command: any) { if (command instanceof List) return page; return { Body: Readable.from([]) }; } };
    await assert.rejects(captureVerifiedSource({ client: c, commands, bucket: 'synthetic', prefix: 'prefix/', sourceName: 'source', destination: {}, previous: new Map(), verifyPrevious: async () => false, upload: async () => ({ file: 'x', bytes: 0, sha256 }) }));
  }
});
test('limits parallel copies and waits for the entire failing batch to settle', async () => {
  let active = 0, maxActive = 0, finished = 0;
  const c = { async send(command: any) { if (command instanceof List) return { Contents: Array.from({ length: 6 }, (_, i) => ({ Key: `prefix/${i}`, ETag: 'etag', Size: data.length })), IsTruncated: false }; return { Body: Readable.from([data]) }; } };
  const failingUpload = async (input: AsyncIterable<Buffer>) => { const chunks = []; for await (const chunk of input) chunks.push(chunk); active++; maxActive = Math.max(maxActive, active); const number = ++finished; await new Promise((resolve) => setTimeout(resolve, number === 1 ? 2 : 15)); active--; if (number === 1) throw new Error('synthetic failure'); return { file: 'objects/synthetic', bytes: Buffer.concat(chunks).length, sha256 }; };
  await assert.rejects(captureVerifiedSource({ client: c, commands, bucket: 'synthetic', prefix: 'prefix/', sourceName: 'source', destination: {}, previous: new Map(), verifyPrevious: async () => false, upload: failingUpload, parallelism: 3 }), /synthetic failure/);
  assert.equal(maxActive, 3); assert.equal(active, 0); assert.equal(finished, 3);
});
test('an unverified earlier object is copied again', async () => {
  const c = client(), id = createHash('sha256').update('synthetic\0prefix/a\0one').digest('hex');
  const previous = new Map([[id, { file: 'objects/prior.enc', bytes: data.length, sha256 }]]);
  const result = await captureVerifiedSource({ client: c, commands, bucket: 'synthetic', prefix: 'prefix/', sourceName: 'source', destination: {}, previous, verifyPrevious: async () => false, upload });
  assert.notEqual(result[0].file, 'objects/prior.enc'); assert.equal(c.calls.filter((x: any) => x instanceof Get).length, 2);
});
test('keeps a free worker busy while another object is still running', async () => {
  let releaseFirst: () => void = () => {};
  const firstWait = new Promise<void>((resolve) => { releaseFirst = resolve; });
  const started: string[] = [];
  const c = { async send(command: any) { if (command instanceof List) return { Contents: Array.from({ length: 3 }, (_, i) => ({ Key: `prefix/${i}`, ETag: 'etag', Size: data.length })), IsTruncated: false }; started.push(command.input.Key); if (command.input.Key === 'prefix/0') await firstWait; if (command.input.Key === 'prefix/2') releaseFirst(); return { Body: Readable.from([data]) }; } };
  const result = await Promise.race([
    captureVerifiedSource({ client: c, commands, bucket: 'synthetic', prefix: 'prefix/', sourceName: 'source', destination: {}, previous: new Map(), verifyPrevious: async () => false, upload, parallelism: 2 }),
    new Promise((_, reject) => setTimeout(() => { releaseFirst(); reject(Error('workers waited for a batch')); }, 1000)),
  ]) as any[];
  assert.deepEqual(result.map((x: any) => x.key), ['prefix/0', 'prefix/1', 'prefix/2']);
  assert.deepEqual(started, ['prefix/0', 'prefix/1', 'prefix/2']);
});
