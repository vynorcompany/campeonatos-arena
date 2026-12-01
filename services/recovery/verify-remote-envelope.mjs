import { createDecipheriv, createHash, timingSafeEqual } from 'node:crypto';

// Verifies the remote ciphertext while retaining only the envelope header and GCM tag.
// Decrypted bytes are hashed in memory and never exposed before authentication.
export async function verifyRemoteEnvelope(input, key, expected) {
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error('Recovery key must contain 32 bytes.');
  if (!expected || !Number.isSafeInteger(expected.bytes) || expected.bytes < 0 || !/^[a-f0-9]{64}$/.test(expected.sha256)) throw new Error('Invalid expected recovery digest.');
  let header = Buffer.alloc(0), tail = Buffer.alloc(0), decipher, bytes = 0;
  const hash = createHash('sha256');
  function digest(data) { bytes += data.length; hash.update(data); }
  for await (const chunk of input) {
    let data = Buffer.from(chunk);
    if (!decipher) {
      const need = 20 - header.length;
      header = Buffer.concat([header, data.subarray(0, need)]);
      data = data.subarray(need);
      if (header.length < 20) continue;
      if (!header.subarray(0, 8).equals(Buffer.from('ARECOV01'))) throw new Error('Invalid recovery envelope.');
      decipher = createDecipheriv('aes-256-gcm', key, header.subarray(8));
    }
    const pending = Buffer.concat([tail, data]);
    const ready = Math.max(0, pending.length - 16);
    if (ready) digest(decipher.update(pending.subarray(0, ready)));
    tail = pending.subarray(ready);
  }
  if (!decipher || tail.length !== 16) throw new Error('Incomplete recovery envelope.');
  decipher.setAuthTag(tail);
  digest(decipher.final());
  const actual = hash.digest(), wanted = Buffer.from(expected.sha256, 'hex');
  if (bytes !== expected.bytes || !timingSafeEqual(actual, wanted)) throw new Error('Recovery digest mismatch.');
  return { bytes, sha256: actual.toString('hex') };
}
