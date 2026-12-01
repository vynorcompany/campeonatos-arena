import { Readable } from 'node:stream';
import { uploadVerifiedObject } from './verified-remote-object.mjs';

// Callers must determine the required components from the recovery contract.
// A recovery-point receipt is returned only after every component AND the
// encrypted manifest have been uploaded and authenticated from the destination.
export async function createVerifiedRecoveryPoint({ required, components, destination, revision, upload = uploadVerifiedObject, validateSnapshots, guard = () => {} }) {
  if (!Array.isArray(required) || !required.length || required.some((name) => typeof name !== 'string' || !name) || new Set(required).size !== required.length) throw new Error('Invalid recovery requirements.');
  if (!Array.isArray(components) || components.length !== required.length || typeof revision !== 'string' || !revision) throw new Error('Incomplete recovery components.');
  const byName = new Map();
  for (const component of components) {
    if (!component || typeof component.name !== 'string' || typeof component.open !== 'function' || byName.has(component.name)) throw new Error('Invalid recovery component.');
    byName.set(component.name, component);
  }
  if (required.some((name) => !byName.has(name))) throw new Error('Incomplete recovery components.');
  const startedAt = new Date().toISOString(), snapshots = [];
  for (const name of required) {
    guard();
    const component = byName.get(name);
    const reused = component.reuse ? await component.reuse() : null;
    let receipt, metadata;
    if (reused) {
      receipt = reused.receipt;
      metadata = reused.metadata;
    } else {
      const input = await component.open();
      if (!input || typeof input[Symbol.asyncIterator] !== 'function') throw new Error('Recovery component is not a readable stream.');
      receipt = await upload(input, destination);
      metadata = component.metadata ? await component.metadata() : undefined;
    }
    if (!receipt || typeof receipt.file !== 'string' || !receipt.file || !Number.isSafeInteger(receipt.bytes) || receipt.bytes < 0 || !/^[a-f0-9]{64}$/.test(receipt.sha256)) throw new Error('Invalid verified object receipt.');
    if (metadata !== undefined && (!metadata || typeof metadata !== 'object' || Array.isArray(metadata))) throw new Error('Invalid recovery metadata.');
    guard();
    snapshots.push({ name, file: receipt.file, bytes: receipt.bytes, sha256: receipt.sha256, ...(metadata === undefined ? {} : { metadata }) });
  }
  if (validateSnapshots) await validateSnapshots(snapshots);
  guard();
  const manifest = { version: 1, startedAt, completedAt: new Date().toISOString(), revision, snapshots };
  const result = await upload(Readable.from([Buffer.from(JSON.stringify(manifest))]), destination);
  guard();
  if (!result || typeof result.file !== 'string' || !result.file || !Number.isSafeInteger(result.bytes) || result.bytes < 0 || !/^[a-f0-9]{64}$/.test(result.sha256)) throw new Error('Invalid verified manifest receipt.');
  return { manifest: result, componentCount: snapshots.length, startedAt, completedAt: manifest.completedAt };
}
