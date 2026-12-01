import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, chmod } from 'node:fs/promises';
import { once } from 'node:events';
// @ts-expect-error deployment module
import { isolatedTmpfsTarget } from '../services/recovery/isolated-tmpfs-target.mjs';

test('writes private isolated files with a strict quota and no overwrites', async () => {
  const directory = await mkdtemp('/dev/shm/arena-recovery-target-');
  const target = isolatedTmpfsTarget({ directory, maxBytes: 6 });
  assert.equal(await target.assertIsolated(), true);
  const sink = await target.openSourceObject('source', '../key', { bytes: 3 });
  sink.end(Buffer.from('abc')); await once(sink, 'finish');
  assert.equal((await readFile(target.entries()[0].file)).toString(), 'abc');
  await assert.rejects(target.openSourceObject('source', '../key', { bytes: 3 }), /Duplicate/);
  await assert.rejects(target.openComponent('too-large', { bytes: 4 }), /oversized/);
  await chmod(directory, 0o755);
  assert.equal(await target.assertIsolated(), false);
  await chmod(directory, 0o700);
});
