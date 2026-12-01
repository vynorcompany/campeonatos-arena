import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

// Produces the existing ARECOV01 envelope without staging plaintext or ciphertext on disk.
// The result is returned only after the input, authenticated encryption and sink all finish.
export async function encryptToWritable(input, destination, key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error('Recovery key must contain 32 bytes.');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const hash = createHash('sha256');
  let bytes = 0;
  async function* envelope() {
    yield Buffer.concat([Buffer.from('ARECOV01'), iv]);
    for await (const chunk of input) {
      const data = Buffer.from(chunk);
      bytes += data.length;
      hash.update(data);
      const encrypted = cipher.update(data);
      if (encrypted.length) yield encrypted;
    }
    const final = cipher.final();
    if (final.length) yield final;
    yield cipher.getAuthTag();
  }
  await pipeline(Readable.from(envelope()), destination);
  return { sha256: hash.digest('hex'), bytes };
}
