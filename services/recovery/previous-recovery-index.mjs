import { createDecipheriv, createHash, timingSafeEqual } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { arenaRecoveryContract } from './arena-recovery-contract.mjs';

function validReceipt(receipt, prefix, maxBytes) {
  if (!receipt || typeof receipt.file !== 'string' || !receipt.file.startsWith(prefix + '/') || receipt.file.split('/').some((x) => x === '..') || !Number.isSafeInteger(receipt.bytes) || receipt.bytes < 0 || receipt.bytes > maxBytes || !/^[a-f0-9]{64}$/.test(receipt.sha256 || '')) throw new Error('Invalid previous recovery receipt.');
}

async function readJson({ client, commands, bucket, key, prefix, receipt, maxBytes, encoding = 'json-v1' }) {
  if (!['json-v1', 'gzip-json-v1'].includes(encoding)) throw new Error('Unsupported recovery index encoding.');
  validReceipt(receipt, prefix, maxBytes);
  const response = await client.send(new commands.GetObjectCommand({ Bucket: bucket, Key: receipt.file }));
  if (!response.Body || typeof response.Body[Symbol.asyncIterator] !== 'function') throw new Error('Previous recovery object unavailable.');
  const chunks = []; let size = 0;
  for await (const chunk of response.Body) {
    size += chunk.length;
    if (size > receipt.bytes + 36) throw new Error('Previous recovery object exceeds its receipt.');
    chunks.push(Buffer.from(chunk));
  }
  if (size !== receipt.bytes + 36) throw new Error('Previous recovery object is incomplete.');
  const data = Buffer.concat(chunks);
  if (!data.subarray(0, 8).equals(Buffer.from('ARECOV01'))) throw new Error('Invalid recovery envelope.');
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(8, 20));
  decipher.setAuthTag(data.subarray(-16));
  const plaintext = Buffer.concat([decipher.update(data.subarray(20, -16)), decipher.final()]);
  const actual = createHash('sha256').update(plaintext).digest(), expected = Buffer.from(receipt.sha256, 'hex');
  if (!timingSafeEqual(actual, expected)) throw new Error('Previous recovery digest mismatch.');
  const json = encoding === 'gzip-json-v1' ? gunzipSync(plaintext, { maxOutputLength: maxBytes }) : plaintext;
  return JSON.parse(json.toString('utf8'));
}

// Authenticates the point and source indices. Object receipts still need to be
// verified when each referenced object is actually read for restoration.
export async function loadVerifiedRecoveryManifest({ config, client, commands, bucket, key, prefix, receipt, maxIndexBytes = 64 * 1024 * 1024 }) {
  const required = arenaRecoveryContract(config);
  if (!client || typeof commands?.GetObjectCommand !== 'function' || !bucket || !Buffer.isBuffer(key) || key.length !== 32 || typeof prefix !== 'string' || !prefix || prefix.endsWith('/') || !Number.isSafeInteger(maxIndexBytes) || maxIndexBytes < 1) throw new Error('Invalid previous index settings.');
  const manifest = await readJson({ client, commands, bucket, key, prefix, receipt, maxBytes: maxIndexBytes });
  if (manifest?.version !== 1 || !Array.isArray(manifest.snapshots) || manifest.snapshots.length !== required.length) throw new Error('Invalid previous recovery manifest.');
  const entries = new Map();
  for (const item of manifest.snapshots) {
    if (!item || typeof item.name !== 'string' || entries.has(item.name)) throw new Error('Invalid previous recovery manifest.');
    validReceipt(item, prefix, Number.MAX_SAFE_INTEGER);
    entries.set(item.name, item);
  }
  if (required.some((name) => !entries.has(name))) throw new Error('Previous recovery point is incomplete.');
  const frontend = entries.get('snapshot:frontend-application')?.metadata?.application;
  const backend = entries.get('snapshot:backend-application')?.metadata?.application;
  if (!frontend || !backend || frontend.serviceRole !== 'frontend' || backend.serviceRole !== 'backend' || !/^[a-f0-9]{40}$/.test(frontend.revision || '') || frontend.revision !== backend.revision) throw new Error('Invalid previous application identities.');
  return { manifest, entries };
}

export async function loadVerifiedRecoveryPoint({ config, client, commands, bucket, key, prefix, receipt, maxIndexBytes = 64 * 1024 * 1024 }) {
  const { manifest, entries } = await loadVerifiedRecoveryManifest({ config, client, commands, bucket, key, prefix, receipt, maxIndexBytes });
  const sources = new Map();
  for (const source of config.sources) {
    const sourceReceipt = entries.get(`source:${source.name}`);
    const index = await readJson({ client, commands, bucket, key, prefix, receipt: sourceReceipt, maxBytes: maxIndexBytes, encoding: sourceReceipt.metadata?.encoding ?? 'json-v1' });
    if (index?.version !== 1 || index.source !== source.name || !Array.isArray(index.objects) || (['logical-database', 'continuous-recovery'].includes(source.name) && index.objects.length === 0)) throw new Error('Invalid previous source index.');
    const objects = new Map(), keys = new Set();
    for (const object of index.objects) {
      validReceipt(object, prefix, Number.MAX_SAFE_INTEGER);
      if (!/^[a-f0-9]{64}$/.test(object.id || '') || object.source !== source.name || objects.has(object.id) || typeof object.key !== 'string' || !object.key || keys.has(object.key) || typeof object.etag !== 'string' || !object.etag) throw new Error('Invalid previous source entry.');
      keys.add(object.key);
      objects.set(object.id, object);
    }
    sources.set(source.name, objects);
  }
  return { manifest, entries, sources };
}

export async function loadPreviousRecoveryIndex(options) {
  return (await loadVerifiedRecoveryPoint(options)).sources;
}
