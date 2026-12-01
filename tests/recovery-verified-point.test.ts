import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
// @ts-expect-error deployment module
import { createVerifiedRecoveryPoint } from '../services/recovery/verified-recovery-point.mjs';

function fakeUpload(failOn = 0) {
  const contents: Buffer[] = [];
  async function upload(input: AsyncIterable<Buffer>) {
    const chunks = []; for await (const chunk of input) chunks.push(Buffer.from(chunk));
    contents.push(Buffer.concat(chunks));
    if (contents.length === failOn) throw new Error('verification failed');
    const data = contents.at(-1)!;
    return { file: `synthetic/${contents.length}.enc`, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
  }
  return { contents, upload };
}
test('publishes a manifest only after every required component verifies', async () => {
  const { contents, upload } = fakeUpload();
  const result = await createVerifiedRecoveryPoint({ required: ['database', 'files'], components: [{ name: 'files', open: () => Readable.from(['synthetic-files']) }, { name: 'database', open: () => Readable.from(['synthetic-db']) }], destination: {}, revision: 'synthetic', upload });
  assert.equal(result.componentCount, 2); assert.equal(contents.length, 3);
  const manifest = JSON.parse(contents[2].toString());
  assert.deepEqual(manifest.snapshots.map((s: any) => s.name), ['database', 'files']);
});
test('incomplete and duplicate component lists fail before uploading anything', async () => {
  const { contents, upload } = fakeUpload();
  await assert.rejects(createVerifiedRecoveryPoint({ required: ['database', 'files'], components: [{ name: 'database', open: () => Readable.from([]) }], destination: {}, revision: 'synthetic', upload }), /Incomplete/);
  await assert.rejects(createVerifiedRecoveryPoint({ required: ['database', 'files'], components: [{ name: 'database', open: () => Readable.from([]) }, { name: 'database', open: () => Readable.from([]) }], destination: {}, revision: 'synthetic', upload }), /Invalid/);
  assert.equal(contents.length, 0);
});
test('component or manifest verification failure never returns a complete point', async () => {
  for (const failOn of [1, 2]) {
    const { contents, upload } = fakeUpload(failOn);
    await assert.rejects(createVerifiedRecoveryPoint({ required: ['database'], components: [{ name: 'database', open: () => Readable.from(['synthetic']) }], destination: {}, revision: 'synthetic', upload }), /verification failed/);
    assert.equal(contents.length, failOn);
  }
});
test('an interruption between components cannot publish a manifest', async () => {
  const { contents, upload } = fakeUpload(); let stopped = false;
  await assert.rejects(createVerifiedRecoveryPoint({ required: ['first', 'second'], components: [{ name: 'first', open: () => Readable.from(['a']) }, { name: 'second', open: () => Readable.from(['b']) }], destination: {}, revision: 'synthetic', upload: async (input: any) => { const receipt = await upload(input); stopped = true; return receipt; }, guard: () => { if (stopped) throw Error('interrupted'); } }), /interrupted/);
  assert.equal(contents.length, 1);
});
