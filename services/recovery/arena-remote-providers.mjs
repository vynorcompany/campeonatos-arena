import { captureVerifiedSource } from './verified-source.mjs';
import { openSnapshotStream } from './snapshot-stream-provider.mjs';
import { verifyRemoteEnvelope } from './verify-remote-envelope.mjs';

// Secrets returned by getServiceVariables stay in memory and are never logged.
export function arenaRemoteProviders({ destination, commands, getServiceVariables, createSourceClient, snapshotTransport, previousSources = new Map(), previousSnapshots = new Map(), sourceParallelism = 8, onProgress }) {
  if (!destination?.client || !destination.bucket || !destination.key || typeof getServiceVariables !== 'function' || typeof createSourceClient !== 'function' || !snapshotTransport || !(previousSources instanceof Map) || !(previousSnapshots instanceof Map) || !Number.isSafeInteger(sourceParallelism) || sourceParallelism < 1 || sourceParallelism > 8) throw new Error('Invalid remote recovery providers.');
  async function verifyPrevious(receipt) {
    let response;
    try { response = await destination.client.send(new commands.GetObjectCommand({ Bucket: destination.bucket, Key: receipt.file })); }
    catch (error) { if (error?.$metadata?.httpStatusCode === 404 || error?.name === 'NoSuchKey') return false; throw error; }
    if (!response.Body || typeof response.Body[Symbol.asyncIterator] !== 'function') throw new Error('Previous object is unavailable.');
    await verifyRemoteEnvelope(response.Body, destination.key, receipt);
    return true;
  }
  async function readConfiguration(service) {
    if (!service?.serviceId) throw new Error('Recovery service is missing.');
    const result = await getServiceVariables(service.serviceId);
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error('Recovery service configuration unavailable.');
    return result;
  }
  async function captureSource(source) {
    if (!source?.serviceId || !source.variables) throw new Error('Recovery source is missing.');
    const env = await readConfiguration(source), map = source.variables;
    const bucket = env[map.bucket], prefix = (env[map.prefix] || source.prefix || '').replace(/^\/+/, '').replace(/\/?$/, '/');
    if (!bucket || !prefix || prefix === '/' || !env[map.endpoint] || !env[map.key] || !env[map.secret]) throw new Error('Recovery source settings are incomplete.');
    const sourceClient = createSourceClient({ endpoint: env[map.endpoint], region: env[map.region] || 'auto', forcePathStyle: true, credentials: { accessKeyId: env[map.key], secretAccessKey: env[map.secret] } });
    try {
      return await captureVerifiedSource({ client: sourceClient, commands, bucket, prefix, sourceName: source.name, destination, previous: previousSources.get(source.name) || new Map(), verifyPrevious, parallelism: sourceParallelism, minimumObjects: ['logical-database', 'continuous-recovery'].includes(source.name) ? 1 : 0, onProgress });
    } finally { sourceClient.destroy?.(); }
  }
  async function openSnapshot(snapshot) { return openSnapshotStream(snapshot, snapshotTransport); }
  async function reuseSnapshot(snapshot) {
    const prior = previousSnapshots.get(`snapshot:${snapshot.name}`), expected = prior?.metadata?.application;
    if (!prior || !expected || snapshot.kind !== 'application' || !['frontend', 'backend'].includes(snapshot.serviceRole) || typeof snapshotTransport.readApplicationIdentity !== 'function') return null;
    const identity = (value) => value && ({ serviceRole: value.serviceRole, revision: value.revision, buildId: value.buildId, project: value.project });
    const before = identity(await snapshotTransport.readApplicationIdentity(snapshot));
    if (!before || before.serviceRole !== snapshot.serviceRole || !/^[a-f0-9]{40}$/.test(before.revision || '') || !/^[A-Za-z0-9_-]{1,128}$/.test(before.buildId || '') || !new RegExp(`^\\.service-build/${snapshot.serviceRole}-[A-Za-z0-9]+$`).test(before.project || '') || JSON.stringify(before) !== JSON.stringify(identity(expected))) return null;
    if (!await verifyPrevious(prior)) return null;
    const after = identity(await snapshotTransport.readApplicationIdentity(snapshot));
    if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error('Application changed during recovery verification.');
    return { receipt: prior, metadata: { kind: snapshot.kind, serviceRole: snapshot.serviceRole, application: before } };
  }
  return { captureSource, openSnapshot, readConfiguration, reuseSnapshot };
}
