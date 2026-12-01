import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function validManifest(value) {
  return value && typeof value.file === 'string' && value.file && Number.isSafeInteger(value.bytes) && value.bytes >= 0 && /^[a-f0-9]{64}$/.test(value.sha256 || '');
}

// Stores a small encrypted pointer using S3 conditional writes. Earlier
// manifests and objects remain immutable and are never deleted by this store.
export function s3CheckpointStore({ client, commands, bucket, objectKey, key, maxBytes = 1024 * 1024 }) {
  if (!client || !bucket || !objectKey || !Buffer.isBuffer(key) || key.length !== 32 || typeof commands?.GetObjectCommand !== 'function' || typeof commands?.PutObjectCommand !== 'function' || !Number.isSafeInteger(maxBytes) || maxBytes < 128) throw new Error('Invalid checkpoint store settings.');
  async function read() {
    let response;
    try { response = await client.send(new commands.GetObjectCommand({ Bucket: bucket, Key: objectKey })); }
    catch (error) { if (error?.$metadata?.httpStatusCode === 404 || error?.name === 'NoSuchKey') return null; throw error; }
    if (!response.ETag || !response.Body || typeof response.Body[Symbol.asyncIterator] !== 'function') throw new Error('Invalid checkpoint response.');
    const chunks = []; let size = 0;
    for await (const chunk of response.Body) { size += chunk.length; if (size > maxBytes + 36) throw new Error('Checkpoint exceeds size limit.'); chunks.push(Buffer.from(chunk)); }
    const data = Buffer.concat(chunks);
    if (data.length < 36 || data.subarray(0, 8).toString() !== 'ARECOV01') throw new Error('Invalid checkpoint envelope.');
    const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(8, 20)); decipher.setAuthTag(data.subarray(-16));
    const value = JSON.parse(Buffer.concat([decipher.update(data.subarray(20, -16)), decipher.final()]).toString());
    if (value?.schema !== 1 || !validManifest(value.manifest)) throw new Error('Invalid checkpoint data.');
    return { version: response.ETag, manifest: value.manifest };
  }
  async function compareAndSwap(expectedVersion, point) {
    if (!(expectedVersion === null || (typeof expectedVersion === 'string' && expectedVersion)) || !validManifest(point?.manifest)) throw new Error('Invalid checkpoint update.');
    const plaintext = Buffer.from(JSON.stringify({ schema: 1, manifest: point.manifest }));
    if (plaintext.length > maxBytes) throw new Error('Checkpoint exceeds size limit.');
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv);
    const body = Buffer.concat([Buffer.from('ARECOV01'), iv, cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
    try {
      await client.send(new commands.PutObjectCommand({ Bucket: bucket, Key: objectKey, Body: body, ContentLength: body.length, ContentType: 'application/octet-stream', ...(expectedVersion === null ? { IfNoneMatch: '*' } : { IfMatch: expectedVersion }) }));
    } catch (error) {
      if ([409, 412].includes(error?.$metadata?.httpStatusCode)) return false;
      throw error;
    }
    const stored = await read();
    return !!stored && stored.manifest.file === point.manifest.file && stored.manifest.bytes === point.manifest.bytes && stored.manifest.sha256 === point.manifest.sha256;
  }
  return { read, compareAndSwap };
}
