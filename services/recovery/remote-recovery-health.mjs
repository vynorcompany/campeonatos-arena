import { readFile, stat } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';
import { remoteDestinationSettings } from './remote-runtime.mjs';
import { s3CheckpointStore } from './s3-checkpoint-store.mjs';
import { loadVerifiedRecoveryManifest } from './previous-recovery-index.mjs';
import { reportRecovery } from './monitor.mjs';

// This checks point freshness and authenticates its manifest, not every object.
export function checkRecoveryFreshness({ checkpoint, manifest, now = Date.now(), maxAgeMs = 2 * 60 * 60 * 1000 }) {
  if (!checkpoint?.manifest || !manifest || !Number.isFinite(now) || !Number.isSafeInteger(maxAgeMs) || maxAgeMs < 1) throw new Error('Remote recovery point unavailable.');
  const started = Date.parse(manifest.startedAt), completed = Date.parse(manifest.completedAt);
  if (!Number.isFinite(started) || !Number.isFinite(completed) || started > completed || completed > now || now - started > maxAgeMs) throw new Error('Remote recovery point is stale or invalid.');
  return { startedAt: manifest.startedAt, completedAt: manifest.completedAt, ageMs: now - started, objectIntegrityChecked: false };
}

export function checkRecoveryServiceResult(execute = execFileSync) {
  const value = execute('/usr/bin/systemctl', ['show', 'arena-remote-recovery.service', '--property=Result', '--value'], { encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  if (value !== 'success') throw new Error('The latest remote recovery service run failed.');
}

export async function runConfiguredRemoteHealth({ config, env, sdk, read = readFile, inspect = stat, now = Date.now(), checkService = checkRecoveryServiceResult }) {
  const settings = remoteDestinationSettings(env);
  if (env.ARENA_REMOTE_REQUIRE_SERVICE_SUCCESS === '1') checkService();
  if (!isAbsolute(config?.keyFile || '') || ((await inspect(config.keyFile)).mode & 0o077) !== 0) throw new Error('Private recovery key unavailable.');
  const key = await read(config.keyFile);
  if (!Buffer.isBuffer(key) || key.length !== 32 || typeof sdk?.S3Client !== 'function') throw new Error('Invalid recovery health settings.');
  const client = new sdk.S3Client({ endpoint: settings.endpoint, region: settings.region, forcePathStyle: true, credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey } });
  try {
    const store = s3CheckpointStore({ client, commands: sdk, bucket: settings.bucket, objectKey: settings.checkpointKey, key });
    const checkpoint = await store.read();
    if (!checkpoint) throw new Error('Remote recovery point unavailable.');
    const { manifest } = await loadVerifiedRecoveryManifest({ config, client, commands: sdk, bucket: settings.bucket, key, prefix: settings.prefix, receipt: checkpoint.manifest });
    return checkRecoveryFreshness({ checkpoint, manifest, now, maxAgeMs: config.remoteMaxAgeMs ?? 2 * 60 * 60 * 1000 });
  } finally { client.destroy(); }
}

// Enable only after the legacy monitor has been updated to stop reporting the
// local copy under the same identifier. Delivery failure remains visible.
export async function runReportedRemoteHealth({ config, report = reportRecovery, health = runConfiguredRemoteHealth, ...options }) {
  if (config?.remoteReportToApp !== true) return health({ config, ...options });
  if (!config.notificationServiceId || !config.appOrigin || !config.directory) throw new Error('Remote recovery monitor configuration is incomplete.');
  let result;
  try { result = await health({ config, ...options }); }
  catch (error) {
    try { await report(config, 'independent-copy', false); } catch { /* Preserve the health failure. */ }
    throw error;
  }
  if (await report(config, 'independent-copy', true) !== true) throw new Error('Remote recovery monitor delivery failed.');
  return result;
}
