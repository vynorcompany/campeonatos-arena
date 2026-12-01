import { readRecoveryCatalogEntry } from './recovery-point-catalog.mjs';
import { loadVerifiedRecoveryPoint } from './previous-recovery-index.mjs';
import { assessRetention } from './retention-assessment.mjs';

// Advisory only. A paginated S3 listing is not an atomic snapshot of concurrent
// writers; even a stable active checkpoint does not authorize object deletion.
export async function assessRemoteRetention({ config, client, commands, bucket, key, prefix, checkpointStore, now = Date.now(), policy, maxPoints = 10000, readEntry = readRecoveryCatalogEntry, loadPoint = loadVerifiedRecoveryPoint }) {
  if (!client || typeof commands?.ListObjectsV2Command !== 'function' || !bucket || typeof prefix !== 'string' || !prefix || !checkpointStore || typeof checkpointStore.read !== 'function' || !Number.isSafeInteger(maxPoints) || maxPoints < 1) throw new Error('Invalid remote retention settings.');
  const before = await checkpointStore.read();
  if (!before?.version || !before.manifest?.file) throw new Error('Active recovery point is unavailable.');
  const records = [], files = new Set(), tokens = new Set(), manifests = new Set(); let token;
  do {
    const page = await client.send(new commands.ListObjectsV2Command({ Bucket: bucket, Prefix: `${prefix}/points/`, ...(token ? { ContinuationToken: token } : {}) }));
    if (!page || typeof page.IsTruncated !== 'boolean' || (page.Contents !== undefined && !Array.isArray(page.Contents)) || (!page.IsTruncated && page.NextContinuationToken)) throw new Error('Invalid recovery catalog listing.');
    for (const item of page.Contents || []) {
      if (typeof item.Key !== 'string' || !item.Key.startsWith(`${prefix}/points/`) || files.has(item.Key) || records.length >= maxPoints) throw new Error('Invalid recovery catalog object.');
      files.add(item.Key);
      const point = await readEntry({ client, commands, bucket, key, prefix, file: item.Key });
      if (manifests.has(point.manifest.file)) throw new Error('Duplicate recovery manifest in catalog.');
      manifests.add(point.manifest.file); records.push({ id: point.manifest.file, completedAt: point.completedAt, authenticated: true, catalogFile: item.Key, point });
    }
    if (!page.IsTruncated) break;
    if (typeof page.NextContinuationToken !== 'string' || !page.NextContinuationToken || tokens.has(page.NextContinuationToken)) throw new Error('Invalid recovery catalog pagination.');
    token = page.NextContinuationToken; tokens.add(token);
  } while (true);
  const active = records.find((item) => item.id === before.manifest.file);
  if (!active || active.point.manifest.sha256 !== before.manifest.sha256 || active.point.manifest.bytes !== before.manifest.bytes) throw new Error('Active point is missing from recovery catalog.');
  const retention = assessRetention({ points: records, catalogComplete: true, activePointId: active.id, now, ...(policy ? { policy } : {}) });
  const keep = new Set(retention.keep), protectedObjects = new Set(), expiredObjects = new Set();
  for (const record of records) {
    const point = await loadPoint({ config, client, commands, bucket, key, prefix, receipt: record.point.manifest });
    if (!(point?.entries instanceof Map) || !(point?.sources instanceof Map) || point.manifest?.startedAt !== record.point.startedAt || point.manifest?.completedAt !== record.point.completedAt || point.entries.size !== record.point.componentCount) throw new Error('Recovery catalog does not match its manifest.');
    const target = keep.has(record.id) ? protectedObjects : expiredObjects;
    target.add(record.catalogFile); target.add(record.id);
    for (const entry of point.entries.values()) target.add(entry.file);
    for (const objects of point.sources.values()) {
      if (!(objects instanceof Map)) throw new Error('Invalid recovery object index.');
      for (const object of objects.values()) target.add(object.file);
    }
  }
  const after = await checkpointStore.read();
  if (!after || after.version !== before.version || after.manifest?.file !== before.manifest.file || after.manifest?.sha256 !== before.manifest.sha256) throw new Error('Recovery checkpoint changed during assessment.');
  return { retainedPoints: retention.keep, eligiblePoints: retention.eligiblePoints, protectedObjects: protectedObjects.size, eligibleObjects: [...expiredObjects].filter((file) => !protectedObjects.has(file)).sort(), policy: retention.policy, snapshotAtomic: false, deletionAuthorized: false };
}
