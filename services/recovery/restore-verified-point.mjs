import { loadVerifiedRecoveryPoint } from './previous-recovery-index.mjs';
import { restoreRemoteObject } from './restore-remote-object.mjs';

// The caller owns isolation and must provide fresh, isolated writable sinks.
// This function does not promote, replace, or delete any existing data.
export async function restoreVerifiedPoint({ config, client, commands, bucket, key, prefix, receipt, target, load = loadVerifiedRecoveryPoint, restore = restoreRemoteObject }) {
  if (!target || typeof target.assertIsolated !== 'function' || typeof target.openComponent !== 'function' || typeof target.openSourceObject !== 'function') throw new Error('An isolated recovery target is required.');
  if (await target.assertIsolated() !== true) throw new Error('Recovery target is not isolated.');
  const point = await load({ config, client, commands, bucket, key, prefix, receipt });
  if (!(point?.entries instanceof Map) || !(point?.sources instanceof Map)) throw new Error('Invalid authenticated recovery point.');
  let components = 0, objects = 0;
  for (const [name, item] of point.entries) {
    if (name.startsWith('source:')) continue; // The loader already authenticated the source indices.
    if (!name.startsWith('snapshot:') && !name.startsWith('configuration:')) throw new Error('Invalid recovery component.');
    await restore({ client, commands, bucket, key: item.file, receipt: item, encryptionKey: key, openIsolatedSink: () => target.openComponent(name, item) });
    components++;
  }
  for (const [source, entries] of point.sources) {
    if (!(entries instanceof Map)) throw new Error('Invalid source recovery index.');
    for (const item of entries.values()) {
      await restore({ client, commands, bucket, key: item.file, receipt: item, encryptionKey: key, openIsolatedSink: () => target.openSourceObject(source, item.key, item) });
      objects++;
    }
  }
  return { components, objects, completedAt: new Date().toISOString() };
}
