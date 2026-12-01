import { createDecipheriv, createHash, timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { verifyRemoteEnvelope } from './verify-remote-envelope.mjs';

// Restores only to a caller-provided isolated sink. The first pass authenticates
// the entire object; the second is pinned to the same S3 ETag and authenticated
// again. A failed sink must be discarded and must never be promoted to live use.
export async function restoreRemoteObject({ client, commands, bucket, key, receipt, encryptionKey, openIsolatedSink }) {
  if (!client || typeof commands?.GetObjectCommand !== 'function' || !bucket || !key || typeof openIsolatedSink !== 'function') throw new Error('Invalid restore configuration.');
  const first = await client.send(new commands.GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!first.Body || typeof first.ETag !== 'string' || !first.ETag) throw new Error('Restore object lacks a stable identity.');
  await verifyRemoteEnvelope(first.Body, encryptionKey, receipt);
  const second = await client.send(new commands.GetObjectCommand({ Bucket: bucket, Key: key, IfMatch: first.ETag }));
  if (!second.Body || second.ETag !== first.ETag) throw new Error('Restore object changed between verification and recovery.');
  async function* plaintext() {
    let header = Buffer.alloc(0), tail = Buffer.alloc(0), decipher, bytes = 0;
    const hash = createHash('sha256');
    function update(data) { bytes += data.length; hash.update(data); return data; }
    for await (const chunk of second.Body) {
      let data = Buffer.from(chunk);
      if (!decipher) {
        const need = 20 - header.length;
        header = Buffer.concat([header, data.subarray(0, need)]); data = data.subarray(need);
        if (header.length < 20) continue;
        if (!header.subarray(0, 8).equals(Buffer.from('ARECOV01'))) throw new Error('Invalid recovery envelope.');
        decipher = createDecipheriv('aes-256-gcm', encryptionKey, header.subarray(8));
      }
      const pending = Buffer.concat([tail, data]);
      const ready = Math.max(0, pending.length - 16);
      if (ready) yield update(decipher.update(pending.subarray(0, ready)));
      tail = pending.subarray(ready);
    }
    if (!decipher || tail.length !== 16) throw new Error('Incomplete recovery envelope.');
    decipher.setAuthTag(tail);
    const final = update(decipher.final());
    const actual = hash.digest();
    if (bytes !== receipt.bytes || !timingSafeEqual(actual, Buffer.from(receipt.sha256, 'hex'))) throw new Error('Restored object digest mismatch.');
    if (final.length) yield final;
  }
  const sink = await openIsolatedSink();
  if (!sink || typeof sink.write !== 'function') throw new Error('An isolated writable sink is required.');
  await pipeline(Readable.from(plaintext()), sink);
  return { bytes: receipt.bytes, sha256: receipt.sha256, etag: first.ETag };
}
