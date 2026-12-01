// The current Arena recovery contract includes its databases, uploaded files,
// messaging state, Redis, both deployed artifacts, configuration and PITR
// repositories. Removing one requires a separately validated recovery design.
const requiredSources = ['logical-database', 'continuous-recovery'];
const requiredSnapshots = new Map([
  ['application-database', ['postgres']],
  ['uploads', ['files']],
  ['whatsapp-instances', ['files']],
  ['whatsapp-database', ['postgres']],
  ['redis', ['redis']],
  ['postgres-health', ['postgres-status']],
  ['frontend-application', ['application', 'frontend']],
  ['backend-application', ['application', 'backend']],
]);
const requiredConfigurations = ['frontend', 'postgres', 'whatsapp', 'whatsapp-postgres', 'redis', 'logical-backup', 'backend'];

function names(items, category) {
  if (!Array.isArray(items)) throw new Error(`Missing recovery ${category}.`);
  const result = new Map();
  for (const item of items) {
    if (!item || typeof item.name !== 'string' || !item.name || result.has(item.name)) throw new Error(`Invalid recovery ${category}.`);
    result.set(item.name, item);
  }
  return result;
}

export function arenaRecoveryContract(config) {
  const sources = names(config?.sources, 'sources');
  const snapshots = names(config?.snapshots, 'snapshots');
  const configurations = names(config?.configurationServices, 'configurations');
  if (requiredSources.some((name) => !sources.has(name)) || requiredConfigurations.some((name) => !configurations.has(name))) throw new Error('Required recovery data is missing.');
  for (const [name, [kind, role]] of requiredSnapshots) {
    const item = snapshots.get(name);
    if (!item || item.kind !== kind || (role && item.serviceRole !== role)) throw new Error('Required recovery data is missing.');
  }
  // Include additional configured components rather than silently ignoring them.
  return [
    ...[...sources.keys()].map((name) => `source:${name}`),
    ...[...snapshots.keys()].map((name) => `snapshot:${name}`),
    ...[...configurations.keys()].map((name) => `configuration:${name}`),
  ];
}
