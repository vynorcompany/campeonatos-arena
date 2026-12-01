import { readFile, realpath } from 'node:fs/promises';
import { isAbsolute, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Production recovery must execute a committed release matching its private
// configuration. A mutable checkout or unversioned directory is rejected.
export async function checkRecoveryRelease({ configPath, prefix, checkpointKey, modulePath = fileURLToPath(import.meta.url), releasesRoot = '/opt/arena-recovery/releases', read = readFile, resolveReal = realpath }) {
  if (prefix !== undefined && (!prefix || !/^[A-Za-z0-9][A-Za-z0-9_/-]*$/.test(prefix) || prefix.endsWith('/') || prefix.split('/').some((part) => !part || part === '..') || (checkpointKey && checkpointKey !== `${prefix}/state/current.enc`))) throw new Error('Invalid production recovery checkpoint.');
  if (!isAbsolute(configPath || '') || !isAbsolute(modulePath) || !isAbsolute(releasesRoot)) throw new Error('Invalid release verification paths.');
  const [configBytes, root, actual] = await Promise.all([read(configPath), resolveReal(releasesRoot), resolveReal(modulePath)]);
  const parts = relative(root, actual).split(sep), revision = parts[0];
  if (parts.length !== 4 || !/^[a-f0-9]{40}$/.test(revision) || parts[1] !== 'services' || parts[2] !== 'recovery' || parts[3] !== 'release-check.mjs') throw new Error('Recovery is not running from a versioned release.');
  const config = JSON.parse(configBytes.toString());
  if (config.revision !== revision) throw new Error('Recovery release does not match its configured revision.');
  return revision;
}

async function cli() {
  try { await checkRecoveryRelease({ configPath: process.env.ARENA_RECOVERY_CONFIG, prefix: process.env.ARENA_REMOTE_PREFIX ?? '', checkpointKey: process.env.ARENA_REMOTE_CHECKPOINT_KEY }); }
  catch { console.error('A versão instalada da recuperação não corresponde à configuração aprovada.'); process.exitCode = 1; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) cli();
