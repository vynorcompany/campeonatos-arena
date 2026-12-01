import { Readable } from 'node:stream';
import { createGzip } from 'node:zlib';
import { arenaRecoveryContract } from './arena-recovery-contract.mjs';
import { createVerifiedRecoveryPoint } from './verified-recovery-point.mjs';

async function* sourceIndexJson(name, objects) {
  yield `{"version":1,"source":${JSON.stringify(name)},"objects":[`;
  for (let index = 0; index < objects.length; index++) {
    const value = JSON.stringify(objects[index]);
    if (value === undefined) throw new Error('Invalid source index entry.');
    yield `${index ? ',' : ''}${value}`;
  }
  yield ']}';
}

// Providers must capture their complete source or fail; the source index and
// service configurations are encrypted by the point writer, never logged.
export async function createVerifiedArenaPoint({ config, destination, captureSource, openSnapshot, readConfiguration, reuseSnapshot, createPoint = createVerifiedRecoveryPoint, guard }) {
  const required = arenaRecoveryContract(config);
  if (typeof captureSource !== 'function' || typeof openSnapshot !== 'function' || typeof readConfiguration !== 'function') throw new Error('Recovery providers are required.');
  const components = [
    ...config.sources.map((source) => ({ name: `source:${source.name}`, async open() {
      const objects = await captureSource(source);
      if (!Array.isArray(objects)) throw new Error('Invalid verified source index.');
      const input = Readable.from(sourceIndexJson(source.name, objects)), gzip = createGzip({ level: 6 });
      input.on('error', (error) => gzip.destroy(error));
      gzip.once('error', () => input.destroy());
      return input.pipe(gzip);
    }, async metadata() { return { encoding: 'gzip-json-v1' }; } })),
    ...config.snapshots.map((snapshot) => {
      let result;
      return { name: `snapshot:${snapshot.name}`, ...(snapshot.kind === 'application' && reuseSnapshot ? { reuse: () => reuseSnapshot(snapshot) } : {}), async open() {
        result = await openSnapshot(snapshot);
        return result?.stream;
      }, async metadata() {
        if (!result) throw new Error('Snapshot was not opened.');
        if (snapshot.kind === 'application' && !result.application) throw new Error('Application identity is missing.');
        if (snapshot.kind === 'postgres-status' && !result.postgresStatus) throw new Error('Database recovery status is missing.');
        return { kind: snapshot.kind, ...(snapshot.serviceRole ? { serviceRole: snapshot.serviceRole } : {}), ...(result.application ? { application: result.application } : {}), ...(result.postgresStatus ? { postgresStatus: result.postgresStatus } : {}) };
      } };
    }),
    ...config.configurationServices.map((service) => ({ name: `configuration:${service.name}`, async open() {
      const value = await readConfiguration(service);
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid service configuration.');
      return Readable.from([Buffer.from(JSON.stringify(value))]);
    } })),
  ];
  const validateSnapshots = (snapshots) => {
    const frontend = snapshots.find((s) => s.name === 'snapshot:frontend-application')?.metadata?.application;
    const backend = snapshots.find((s) => s.name === 'snapshot:backend-application')?.metadata?.application;
    if (!frontend || !backend || frontend.serviceRole !== 'frontend' || backend.serviceRole !== 'backend' || !/^[a-f0-9]{40}$/.test(frontend.revision || '') || frontend.revision !== backend.revision) throw new Error('Split application revisions do not match.');
  };
  return createPoint({ required, components, destination, revision: config.revision, validateSnapshots, guard });
}
