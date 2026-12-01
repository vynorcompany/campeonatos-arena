import { arenaRecoveryContract } from './arena-recovery-contract.mjs';
import { loadVerifiedRecoveryPoint } from './previous-recovery-index.mjs';
import { runRemoteRecovery } from './remote-recovery.mjs';
import { importLegacyIndex } from './import-legacy-index.mjs';
import { appendRecoveryCatalog } from './recovery-point-catalog.mjs';

// The supplied checkpoint store must implement atomic compare-and-swap, with a
// durable receipt. No cleanup or deletion of earlier points occurs here.
export async function advanceRemoteRecovery({ config, destination, commands, getServiceVariables, createSourceClient, snapshotTransport, checkpointStore, allowInitialBaseline = false, legacyEnvelope, loadIndex = loadVerifiedRecoveryPoint, importLegacy = importLegacyIndex, run = runRemoteRecovery, recordPoint = appendRecoveryCatalog, onProgress, guard = () => {} }) {
  guard();
  const required = arenaRecoveryContract(config);
  if (!checkpointStore || typeof checkpointStore.read !== 'function' || typeof checkpointStore.compareAndSwap !== 'function') throw new Error('Atomic recovery checkpoint store is required.');
  const previous = await checkpointStore.read();
  if (previous !== null && (!previous || typeof previous.version !== 'string' || !previous.version || !previous.manifest)) throw new Error('Invalid recovery checkpoint.');
  if (previous === null && !allowInitialBaseline) throw new Error('Initial baseline is not authorized.');
  if (previous !== null && legacyEnvelope !== undefined) throw new Error('Legacy import is only allowed for an initial baseline.');
  const settings = { config, client: destination.client, commands, bucket: destination.bucket, key: destination.key, prefix: destination.prefix };
  const loaded = previous ? await loadIndex({ ...settings, receipt: previous.manifest }) : legacyEnvelope !== undefined ? await importLegacy({ envelope: legacyEnvelope, key: destination.key, config, remotePrefix: destination.prefix }) : { sources: new Map() };
  const previousSources = loaded instanceof Map ? loaded : loaded.sources;
  const previousSnapshots = loaded instanceof Map ? new Map() : (loaded.entries || new Map());
  if (!(previousSources instanceof Map)) throw new Error('Invalid prior source index.');
  if (!(previousSnapshots instanceof Map)) throw new Error('Invalid prior snapshots.');
  const point = await run({ config, destination, commands, getServiceVariables, createSourceClient, snapshotTransport, previousSources, previousSnapshots, initialBaseline: previous === null, onProgress, guard });
  guard();
  if (!point?.manifest || point.componentCount !== required.length) throw new Error('Incomplete new recovery point.');
  // Re-read the newly published encrypted manifest and source indices before
  // advancing the checkpoint. If this fails, the old checkpoint stays intact.
  const verifiedNewSources = await loadIndex({ ...settings, receipt: point.manifest });
  if (!(verifiedNewSources instanceof Map) && !(verifiedNewSources?.sources instanceof Map)) throw new Error('Invalid new source index.');
  guard();
  const catalog = await recordPoint({ destination, point });
  if (!catalog || typeof catalog.file !== 'string' || !catalog.file.startsWith(`${destination.prefix}/points/`) || !Number.isSafeInteger(catalog.bytes) || catalog.bytes < 0 || !/^[a-f0-9]{64}$/.test(catalog.sha256 || '')) throw new Error('Recovery catalog verification failed.');
  guard();
  const committed = await checkpointStore.compareAndSwap(previous?.version ?? null, point);
  if (committed !== true) throw new Error('Recovery checkpoint changed concurrently.');
  return { ...point, catalog };
}
