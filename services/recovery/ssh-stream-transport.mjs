import { spawn as spawnChild } from 'node:child_process';
import { isAbsolute } from 'node:path';
import { successfulProcessStream } from './successful-process-stream.mjs';
import { snapshotCommand } from './snapshot-command.mjs';

// SSH configuration is passed through an anonymous OS pipe, not a file. OpenSSH
// closes extra file descriptors and cannot reopen Node socketpairs via /dev/fd,
// so bash creates a real pipe on stdin; SSH's remote command receives EOF.
// getConfig must obtain the provider's SSH configuration for this exact service.
export function sshStreamTransport({ knownHosts, getConfig, spawn = spawnChild }) {
  if (!isAbsolute(knownHosts || '') || typeof getConfig !== 'function') throw new Error('Invalid SSH transport configuration.');
  async function start(command, snapshot) {
    const config = await getConfig(snapshot);
    if (!(typeof config === 'string' || Buffer.isBuffer(config)) || !config.length || Buffer.byteLength(config) > 1024 * 1024) throw new Error('Invalid SSH configuration.');
    const child = spawn('bash', ['-c', 'exec 0< <(cat); exec ssh -T -F /dev/stdin "$@"', 'recovery-ssh', '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-o', 'StrictHostKeyChecking=yes', '-o', `UserKnownHostsFile=${knownHosts}`, 'arena-recovery', command], { stdio: ['pipe', 'pipe', 'ignore'] });
    const pipe = child.stdin;
    if (!pipe) { child.kill('SIGTERM'); throw new Error('SSH configuration pipe unavailable.'); }
    child.recoverySetup = new Promise((resolve) => {
      pipe.once('error', () => { resolve(false); child.kill('SIGTERM'); });
      pipe.once('finish', () => resolve(true));
    });
    pipe.end(config);
    return child;
  }
  async function readApplicationIdentity(snapshot) {
    const child = await start(snapshotCommand({ kind: 'application-status', serviceRole: snapshot.serviceRole }), snapshot);
    const chunks = []; let bytes = 0;
    for await (const chunk of successfulProcessStream(child)) {
      bytes += chunk.length;
      if (bytes > 1024 * 1024) throw new Error('Application identity exceeds limit.');
      chunks.push(Buffer.from(chunk));
    }
    return JSON.parse(Buffer.concat(chunks).toString());
  }
  return { start, readApplicationIdentity };
}
