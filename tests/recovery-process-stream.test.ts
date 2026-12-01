import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
// @ts-expect-error deployment module
import { successfulProcessStream } from '../services/recovery/successful-process-stream.mjs';
// @ts-expect-error deployment module
import { encryptToWritable } from '../services/recovery/remote-envelope.mjs';
// @ts-expect-error deployment module
import { multipartSink } from '../services/recovery/multipart-sink.mjs';

function mockSink() {
  let completed = false, aborted = false;
  const sink = multipartSink({ async begin() { return 'synthetic'; }, async put() { return 'etag'; }, async finish() { completed = true; }, async abort() { aborted = true; } });
  return { sink, state: () => ({ completed, aborted }) };
}
test('only a successful child can complete its uploaded snapshot', async () => {
  const child = spawn(process.execPath, ['-e', "process.stdout.write('synthetic snapshot')"], { stdio: ['ignore', 'pipe', 'ignore'] });
  const { sink, state } = mockSink();
  const result = await encryptToWritable(successfulProcessStream(child), sink, randomBytes(32));
  assert.equal(result.bytes, Buffer.byteLength('synthetic snapshot'));
  assert.deepEqual(state(), { completed: true, aborted: false });
});
test('partial output followed by a failing child never commits the upload', async () => {
  const child = spawn(process.execPath, ['-e', "process.stdout.write('partial'); process.exitCode = 7"], { stdio: ['ignore', 'pipe', 'ignore'] });
  const { sink, state } = mockSink();
  await assert.rejects(encryptToWritable(successfulProcessStream(child), sink, randomBytes(32)), /snapshot process failed/);
  assert.deepEqual(state(), { completed: false, aborted: true });
});
