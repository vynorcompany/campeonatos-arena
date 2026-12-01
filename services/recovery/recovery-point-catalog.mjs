import { Readable } from 'node:stream';
import { createDecipheriv } from 'node:crypto';
import { uploadVerifiedObject } from './verified-remote-object.mjs';

function validatePoint(point, prefix) {
  const manifest = point?.manifest, start = Date.parse(point?.startedAt), end = Date.parse(point?.completedAt);
  if (typeof prefix !== 'string' || !prefix || !manifest || typeof manifest.file !== 'string' || !manifest.file.startsWith(prefix + '/') || manifest.file.split('/').some((x) => !x || x === '.' || x === '..') || !Number.isSafeInteger(manifest.bytes) || manifest.bytes < 0 || !/^[a-f0-9]{64}$/.test(manifest.sha256 || '') || !Number.isFinite(start) || !Number.isFinite(end) || end < start || !Number.isSafeInteger(point.componentCount) || point.componentCount < 1) throw new Error('Invalid catalog point.');
}

// A catalog entry is a verified candidate, even if concurrent checkpoint
// advancement later fails. It never authorizes deletion or claims promotion.
export async function appendRecoveryCatalog({ destination, point, upload = uploadVerifiedObject }) {
  validatePoint(point, destination?.prefix);
  const value = { version: 1, manifest: point.manifest, startedAt: point.startedAt, completedAt: point.completedAt, componentCount: point.componentCount };
  return upload(Readable.from([Buffer.from(JSON.stringify(value))]), { ...destination, prefix: `${destination.prefix}/points` });
}

// Catalog entries authenticate themselves through AES-GCM; their manifest
// receipts must still be read and authenticated separately before use.
export async function readRecoveryCatalogEntry({ client, commands, bucket, key, prefix, file, maxBytes = 65536 }) {
  if (!client || typeof commands?.GetObjectCommand !== 'function' || !bucket || !Buffer.isBuffer(key) || key.length !== 32 || typeof prefix !== 'string' || !prefix || typeof file !== 'string' || !file.startsWith(`${prefix}/points/`) || file.split('/').some((x) => !x || x === '.' || x === '..') || !Number.isSafeInteger(maxBytes) || maxBytes < 128) throw new Error('Invalid catalog entry request.');
  const response = await client.send(new commands.GetObjectCommand({ Bucket: bucket, Key: file }));
  if (!response.Body || typeof response.Body[Symbol.asyncIterator] !== 'function') throw new Error('Catalog entry unavailable.');
  const chunks = []; let size = 0;
  for await (const chunk of response.Body) { size += chunk.length; if (size > maxBytes + 36) throw new Error('Catalog entry exceeds size limit.'); chunks.push(Buffer.from(chunk)); }
  const data = Buffer.concat(chunks);
  if (data.length < 36 || data.subarray(0, 8).toString() !== 'ARECOV01') throw new Error('Invalid catalog envelope.');
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(8, 20)); decipher.setAuthTag(data.subarray(-16));
  const point = JSON.parse(Buffer.concat([decipher.update(data.subarray(20, -16)), decipher.final()]).toString());
  if (point?.version !== 1) throw new Error('Invalid catalog version.');
  validatePoint(point, prefix);
  return point;
}
