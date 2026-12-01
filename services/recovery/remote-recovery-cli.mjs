import { readFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runConfiguredRemoteRecovery } from './remote-runtime.mjs';
import { runReportedRemoteHealth } from './remote-recovery-health.mjs';

export async function main({ env = process.env, sdk, read = readFile, run = runConfiguredRemoteRecovery, health = runReportedRemoteHealth, operation = 'backup', guard } = {}) {
  if (!isAbsolute(env.ARENA_RECOVERY_CONFIG || '')) throw new Error('An absolute private configuration path is required.');
  if (!['backup', 'health'].includes(operation)) throw new Error('Invalid recovery operation.');
  const config = JSON.parse((await read(env.ARENA_RECOVERY_CONFIG)).toString());
  let effectiveEnv = env;
  if (env.CREDENTIALS_DIRECTORY !== undefined) {
    if (!isAbsolute(env.CREDENTIALS_DIRECTORY) || env.ARENA_REMOTE_ACCESS_KEY || env.ARENA_REMOTE_SECRET_KEY) throw new Error('Invalid private credential configuration.');
    const credentials = JSON.parse((await read(join(env.CREDENTIALS_DIRECTORY, 'arena-remote.json'))).toString());
    if (typeof credentials?.accessKeyId !== 'string' || !credentials.accessKeyId || typeof credentials?.secretAccessKey !== 'string' || !credentials.secretAccessKey) throw new Error('Invalid private recovery credentials.');
    effectiveEnv = { ...env, ARENA_REMOTE_ACCESS_KEY: credentials.accessKeyId, ARENA_REMOTE_SECRET_KEY: credentials.secretAccessKey };
  }
  return (operation === 'health' ? health : run)({ config, env: effectiveEnv, sdk, guard });
}

async function cli() {
  const operation = process.argv[2] === '--health' ? 'health' : process.argv[2] === undefined ? 'backup' : 'invalid';
  let stopping = false;
  const stop = () => { stopping = true; };
  const guard = () => { if (stopping) throw new Error('Recovery was interrupted.'); };
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
  try {
    const result = await main({ sdk: await import('@aws-sdk/client-s3'), operation, guard });
    guard();
    console.log(JSON.stringify({ ok: true, operation, componentCount: result.componentCount, completedAt: result.completedAt }));
  } catch {
    // Provider errors may contain credentials or private service details.
    console.error(operation === 'health' ? 'A verificação da cópia remota não foi concluída.' : 'A cópia remota de recuperação não foi concluída.');
    process.exitCode = 1;
  } finally { process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) cli();
