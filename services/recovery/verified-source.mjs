import { createHash } from 'node:crypto';
import { uploadVerifiedObject } from './verified-remote-object.mjs';

// Reuses an earlier receipt only if the caller independently confirms that the
// named destination object is still available and matches its verified receipt.
export async function captureVerifiedSource({ client, commands, bucket, prefix, sourceName, destination, previous = new Map(), verifyPrevious, upload = uploadVerifiedObject, parallelism = 4, minimumObjects = 0, onProgress }) {
  if (!client || !bucket || !prefix || !sourceName || typeof commands?.ListObjectsV2Command !== 'function' || typeof commands?.GetObjectCommand !== 'function') throw new Error('Invalid source configuration.');
  if (!(previous instanceof Map) || typeof verifyPrevious !== 'function') throw new Error('Prior-object verification is required.');
  if (!Number.isSafeInteger(parallelism) || parallelism < 1 || parallelism > 8) throw new Error('Invalid source parallelism.');
  if (!Number.isSafeInteger(minimumObjects) || minimumObjects < 0) throw new Error('Invalid source minimum.');
  if (onProgress !== undefined && typeof onProgress !== 'function') throw new Error('Invalid recovery progress handler.');
  const captured = [], seenKeys = new Set(), seenTokens = new Set();
  let token;
  do {
    const page = await client.send(new commands.ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ...(token ? { ContinuationToken: token } : {}) }));
    if (!page || typeof page.IsTruncated !== 'boolean' || (page.Contents !== undefined && !Array.isArray(page.Contents)) || (!page.IsTruncated && page.NextContinuationToken)) throw new Error('Invalid source listing.');
    const items = [];
    for (const object of page.Contents || []) {
      if (typeof object.Key !== 'string' || !object.Key.startsWith(prefix)) throw new Error('Invalid listed source key.');
      if (object.Key.endsWith('/')) continue;
      if (seenKeys.has(object.Key) || typeof object.ETag !== 'string' || !object.ETag || !Number.isSafeInteger(object.Size) || object.Size < 0) throw new Error('Invalid listed source object.');
      seenKeys.add(object.Key);
      items.push(object);
    }
    const results = new Array(items.length); let next = 0, failure;
    async function capture(object) {
      const id = createHash('sha256').update(bucket + '\0' + object.Key + '\0' + object.ETag).digest('hex');
      const prior = previous.get(id);
      let receipt;
      if (prior && prior.bytes === object.Size && typeof prior.file === 'string' && prior.file && /^[a-f0-9]{64}$/.test(prior.sha256 || '') && await verifyPrevious(prior)) receipt = prior;
      else {
        const response = await client.send(new commands.GetObjectCommand({ Bucket: bucket, Key: object.Key, IfMatch: object.ETag }));
        if (!response.Body || typeof response.Body[Symbol.asyncIterator] !== 'function') throw new Error('Source object has no readable body.');
        receipt = await upload(response.Body, destination);
      }
      if (!receipt || receipt.bytes !== object.Size || typeof receipt.file !== 'string' || !receipt.file || !/^[a-f0-9]{64}$/.test(receipt.sha256 || '')) throw new Error('Source object verification failed.');
      return { source: sourceName, key: object.Key, etag: object.ETag, id, file: receipt.file, bytes: receipt.bytes, sha256: receipt.sha256 };
    }
    async function worker() {
      while (!failure && next < items.length) {
        const index = next++;
        try { results[index] = await capture(items[index]); }
        catch (error) { if (!failure) failure = error instanceof Error ? error : new Error('Recovery source failed.'); }
      }
    }
    await Promise.all(Array.from({ length: Math.min(parallelism, items.length) }, worker));
    if (failure) throw failure;
    captured.push(...results);
    if (onProgress) onProgress({ source: sourceName, objects: captured.length });
    if (!page.IsTruncated) break;
    if (typeof page.NextContinuationToken !== 'string' || !page.NextContinuationToken || seenTokens.has(page.NextContinuationToken)) throw new Error('Invalid source pagination.');
    token = page.NextContinuationToken; seenTokens.add(token);
  } while (true);
  if (captured.length < minimumObjects) throw new Error('Required recovery source is empty.');
  return captured;
}
