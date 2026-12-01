import { Readable } from 'node:stream';
import { snapshotCommand } from './snapshot-command.mjs';
import { successfulProcessStream } from './successful-process-stream.mjs';

function applicationIdentity(value, role) {
  if (!['frontend', 'backend'].includes(role) || value?.serviceRole !== role || !/^[a-f0-9]{40}$/.test(value.revision || '') || !/^[A-Za-z0-9_-]{1,128}$/.test(value.buildId || '') || !new RegExp(`^\\.service-build/${role}-[A-Za-z0-9]+$`).test(value.project || '')) throw new Error('Invalid application artifact identity.');
  return { serviceRole: role, revision: value.revision, buildId: value.buildId, project: value.project };
}

export async function openSnapshotStream(snapshot, { start, readApplicationIdentity, now = Date.now }) {
  if (!snapshot || !['postgres', 'files', 'redis', 'postgres-status', 'application'].includes(snapshot.kind) || typeof start !== 'function') throw new Error('Invalid snapshot provider.');
  let identity;
  if (snapshot.kind === 'application') {
    if (typeof readApplicationIdentity !== 'function') throw new Error('Application identity verification is required.');
    identity = applicationIdentity(await readApplicationIdentity(snapshot), snapshot.serviceRole);
  }
  // snapshotCommand accepts a closed set of read-only operations and validates file paths.
  const processStream = successfulProcessStream(await start(snapshotCommand(snapshot), snapshot));
  if (snapshot.kind === 'postgres-status') {
    const chunks = []; let bytes = 0;
    for await (const chunk of processStream) {
      bytes += chunk.length;
      if (bytes > 1024 * 1024) throw new Error('Database recovery status exceeds limit.');
      chunks.push(Buffer.from(chunk));
    }
    const content = Buffer.concat(chunks), status = JSON.parse(content.toString());
    const archived = Date.parse(status.lastArchivedAt), latest = Date.parse(status.latestWriteAt);
    if (!status.pitrTarget || !status.systemIdentifier || !Number.isFinite(archived) || (latest > archived && now() - archived > 300000)) throw new Error('Continuous database recovery is not current.');
    return { stream: Readable.from([content]), postgresStatus: status };
  }
  if (!identity) return { stream: processStream };
  async function* checkedApplication() {
    for await (const chunk of processStream) yield chunk;
    const after = applicationIdentity(await readApplicationIdentity(snapshot), snapshot.serviceRole);
    if (JSON.stringify(identity) !== JSON.stringify(after)) throw new Error('Application changed while the artifact was copied.');
  }
  return { stream: Readable.from(checkedApplication()), application: identity };
}
