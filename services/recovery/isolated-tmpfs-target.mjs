import { constants, createWriteStream } from 'node:fs';
import { realpath, stat, statfs } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { Writable } from 'node:stream';

const TMPFS_MAGIC = 0x01021994;

// The private directory must already exist on tmpfs. Files are never removed
// automatically and must not be promoted without a separate recovery review.
export function isolatedTmpfsTarget({ directory, maxBytes }) {
  if (typeof directory !== 'string' || !directory.startsWith('/') || !Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new Error('Invalid isolated target.');
  const root = resolve(directory), entries = new Map(); let reserved = 0;
  async function assertIsolated() {
    const [actual, metadata, filesystem] = await Promise.all([realpath(root), stat(root), statfs(root)]);
    return actual === root && metadata.isDirectory() && metadata.uid === process.geteuid() && (metadata.mode & 0o077) === 0 && Number(filesystem.type) === TMPFS_MAGIC;
  }
  async function open(kind, parts, receipt) {
    if (!await assertIsolated()) throw new Error('Recovery target is not isolated.');
    if (!receipt || !Number.isSafeInteger(receipt.bytes) || receipt.bytes < 0 || reserved + receipt.bytes > maxBytes || parts.some((x) => typeof x !== 'string' || !x)) throw new Error('Invalid or oversized restore object.');
    const id = createHash('sha256').update(JSON.stringify([kind, ...parts])).digest('hex');
    if (entries.has(id)) throw new Error('Duplicate restore destination.');
    const file = join(root, id + '.restore');
    reserved += receipt.bytes; entries.set(id, { kind, parts, file, bytes: receipt.bytes });
    const output = createWriteStream(file, { flags: constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | constants.O_NOFOLLOW, mode: 0o600 });
    let written = 0;
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        written += chunk.length;
        if (written > receipt.bytes) return callback(new Error('Restore object exceeds its declared size.'));
        output.write(chunk, callback);
      },
      final(callback) { output.end(() => callback(written === receipt.bytes ? null : new Error('Restore object is incomplete.'))); },
      destroy(error, callback) { output.destroy(); callback(error); },
    });
    output.on('error', (error) => sink.destroy(error));
    return sink;
  }
  return {
    assertIsolated,
    openComponent: (name, receipt) => open('component', [name], receipt),
    openSourceObject: (source, key, receipt) => open('source', [source, key], receipt),
    entries: () => [...entries.values()].map((entry) => ({ ...entry, parts: [...entry.parts] })),
  };
}
