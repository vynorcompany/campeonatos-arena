import { readFile, stat } from 'node:fs/promises';
import { isAbsolute, resolve, sep } from 'node:path';
import { recoveryReadCommand } from './read-command.mjs';
import { sshStreamTransport } from './ssh-stream-transport.mjs';
import { s3CheckpointStore } from './s3-checkpoint-store.mjs';
import { advanceRemoteRecovery } from './advance-remote-recovery.mjs';

export function remoteDestinationSettings(env) {
  const { ARENA_REMOTE_ENDPOINT: endpoint, ARENA_REMOTE_REGION: region = 'auto', ARENA_REMOTE_BUCKET: bucket, ARENA_REMOTE_ACCESS_KEY: accessKeyId, ARENA_REMOTE_SECRET_KEY: secretAccessKey, ARENA_REMOTE_PREFIX: prefix } = env;
  let url; try { url = new URL(endpoint); } catch { throw new Error('Invalid remote recovery endpoint.'); }
  if (url.protocol !== 'https:' || url.username || url.password || !bucket || !accessKeyId || !secretAccessKey || !prefix || !/^[A-Za-z0-9][A-Za-z0-9_/-]*$/.test(prefix) || prefix.endsWith('/') || prefix.split('/').some((x) => !x || x === '..')) throw new Error('Invalid remote recovery settings.');
  const checkpointKey = env.ARENA_REMOTE_CHECKPOINT_KEY || `${prefix}/state/current.enc`;
  if (!checkpointKey.startsWith(prefix + '/') || !/^[A-Za-z0-9][A-Za-z0-9_/-]*\.enc$/.test(checkpointKey) || checkpointKey.split('/').some((x) => !x || x === '..')) throw new Error('Invalid remote recovery checkpoint.');
  return { endpoint, region, bucket, prefix, accessKeyId, secretAccessKey, checkpointKey };
}

export async function runConfiguredRemoteRecovery({ config, env, sdk, read = readFile, inspect = stat, execute = recoveryReadCommand, onProgress, guard }) {
  const settings = remoteDestinationSettings(env);
  if (!config || !isAbsolute(config.keyFile || '') || !isAbsolute(config.directory || '') || !isAbsolute(config.identityFile || '') || !isAbsolute(config.knownHosts || '') || !config.projectId || !config.environmentId) throw new Error('Invalid private recovery configuration.');
  if (((await inspect(config.keyFile)).mode & 0o077) !== 0) throw new Error('Recovery key must be private.');
  const key = await read(config.keyFile);
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error('Invalid recovery key.');
  if (typeof sdk?.S3Client !== 'function') throw new Error('S3 client is required.');
  const client = new sdk.S3Client({ endpoint: settings.endpoint, region: settings.region, forcePathStyle: true, credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey } });
  const destination = { client, commands: sdk, bucket: settings.bucket, prefix: settings.prefix, key };
  const store = s3CheckpointStore({ client, commands: sdk, bucket: settings.bucket, objectKey: settings.checkpointKey, key });
  function railway(args) {
    const operator = config.operator ? ['-u', config.operator, '--', config.railwayExecutable || '/usr/local/bin/railway'] : [];
    return execute(config.operator ? 'runuser' : config.railwayExecutable || 'railway', [...operator, ...args], { timeout: 60000, maxBuffer: 10 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  }
  async function getServiceVariables(serviceId) { return JSON.parse(railway(['variables', '-p', config.projectId, '-e', config.environmentId, '-s', serviceId, '--json']).toString()); }
  const transport = sshStreamTransport({ knownHosts: config.knownHosts, async getConfig(snapshot) { return railway(['ssh', 'config', '--dry-run', '-p', config.projectId, '-e', config.environmentId, '-s', snapshot.serviceId, '--alias', 'arena-recovery', '-i', config.identityFile]); } });
  try {
    const checkpoint = await store.read();
    let legacyEnvelope;
    if (!checkpoint && env.ARENA_REMOTE_INITIAL_BASELINE === 'legacy') {
      const status = JSON.parse((await read(resolve(config.directory, 'status.json'))).toString());
      const legacy = resolve(status.manifest || '');
      if (!legacy.startsWith(resolve(config.directory) + sep + 'manifest-') || !legacy.endsWith('.enc') || (await inspect(legacy)).size > 64 * 1024 * 1024) throw new Error('Invalid legacy manifest path.');
      legacyEnvelope = await read(legacy);
    }
    return await advanceRemoteRecovery({ config, destination, commands: sdk, getServiceVariables, createSourceClient: (options) => new sdk.S3Client(options), snapshotTransport: transport, checkpointStore: store, allowInitialBaseline: env.ARENA_REMOTE_INITIAL_BASELINE === 'legacy', legacyEnvelope, onProgress, guard });
  } finally { client.destroy(); }
}
