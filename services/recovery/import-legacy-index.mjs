import { createDecipheriv } from 'node:crypto';
import { arenaRecoveryContract } from './arena-recovery-contract.mjs';
import { splitRecoveryApplications } from './split-drill.mjs';

// Converts an authenticated existing manifest into candidate receipts only.
// Each remote object must still be read and authenticated before reuse.
export function importLegacyIndex({ envelope, key, config, remotePrefix = 'archive' }) {
  arenaRecoveryContract(config);
  if (!Buffer.isBuffer(envelope) || envelope.length < 36 || envelope.length > 64 * 1024 * 1024 || !Buffer.isBuffer(key) || key.length !== 32 || !/^[A-Za-z0-9_/-]+$/.test(remotePrefix) || remotePrefix.startsWith('/') || remotePrefix.endsWith('/') || remotePrefix.split('/').includes('..')) throw new Error('Invalid legacy recovery input.');
  if (!envelope.subarray(0, 8).equals(Buffer.from('ARECOV01'))) throw new Error('Invalid legacy recovery envelope.');
  const decipher = createDecipheriv('aes-256-gcm', key, envelope.subarray(8, 20));
  decipher.setAuthTag(envelope.subarray(-16));
  const manifest = JSON.parse(Buffer.concat([decipher.update(envelope.subarray(20, -16)), decipher.final()]).toString());
  if (!manifest.completedAt || !Array.isArray(manifest.objects) || !Array.isArray(manifest.snapshots) || !splitRecoveryApplications(manifest)) throw new Error('Incomplete legacy recovery manifest.');
  const byName = new Map();
  for (const snapshot of manifest.snapshots) {
    if (!snapshot || typeof snapshot.name !== 'string' || typeof snapshot.kind !== 'string') throw new Error('Invalid legacy snapshots.');
    const id = `${snapshot.kind}\0${snapshot.name}`;
    if (byName.has(id)) throw new Error('Invalid legacy snapshots.');
    byName.set(id, snapshot);
  }
  for (const snapshot of config.snapshots) if (!byName.has(`${snapshot.kind}\0${snapshot.name}`)) throw new Error('Legacy snapshot is missing.');
  for (const service of config.configurationServices) if (!byName.has(`configuration\0${service.name}`)) throw new Error('Legacy configuration is missing.');
  const sources = new Map(config.sources.map((source) => [source.name, new Map()]));
  for (const item of manifest.objects) {
    const match = /^objects\/([a-f0-9]{64})\.enc$/.exec(item?.file || '');
    const index = sources.get(item?.source);
    if (!index || !match || typeof item.key !== 'string' || typeof item.etag !== 'string' || !item.etag || !Number.isSafeInteger(item.bytes) || item.bytes < 0 || !/^[a-f0-9]{64}$/.test(item.sha256 || '') || index.has(match[1])) throw new Error('Invalid legacy source object.');
    index.set(match[1], { source: item.source, id: match[1], file: `${remotePrefix}/${item.file}`, bytes: item.bytes, sha256: item.sha256 });
  }
  return { completedAt: manifest.completedAt, sources };
}
