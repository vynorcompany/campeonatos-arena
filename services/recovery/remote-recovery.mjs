import { arenaRemoteProviders } from './arena-remote-providers.mjs';
import { createVerifiedArenaPoint } from './verified-arena-point.mjs';

// This entry point is deliberately opt-in. A scheduler must supply either a
// verified previous index or explicitly declare an initial baseline; it must
// not accidentally create a new full remote copy on every run.
export async function runRemoteRecovery({ config, destination, commands, getServiceVariables, createSourceClient, snapshotTransport, previousSources, previousSnapshots = new Map(), initialBaseline = false, onProgress, guard = () => {} }) {
  if (!(previousSources instanceof Map) && !initialBaseline) throw new Error('Verified prior source index is required.');
  const providers = arenaRemoteProviders({ destination, commands, getServiceVariables, createSourceClient, snapshotTransport, previousSources: previousSources || new Map(), previousSnapshots, sourceParallelism: config.sourceParallelism ?? 8, onProgress: (value) => { guard(); if (onProgress) onProgress(value); } });
  return createVerifiedArenaPoint({ config, destination, ...providers, guard });
}
