import { cpSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, relative, join, dirname, basename, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

// Generate only API routes. Shared business modules remain in their canonical
// source location; no administrative or athlete page enters the route tree.
export function prepareBackendBuild(root) {
  const directory = join(root, '.service-build');
  mkdirSync(directory, { recursive: true });
  const target = mkdtempSync(join(directory, 'backend-'));
  // mkdtemp starts private (0700); the restricted HTTP user must be able to
  // traverse the generated code directory after the root launcher drops UID.
  chmodSync(target, 0o755);
  cpSync(join(root, 'src/app/api'), join(target, 'src/app/api'), { recursive: true });
  if (existsSync(join(root, 'src/lib/backend/instrumentation.ts'))) {
    writeFileSync(join(target, 'src/instrumentation.ts'), 'export { register } from "@/lib/backend/instrumentation";\n');
  }
  // Compatibility URLs are gateways in the web service, but dispatch locally
  // in the API artifact even when a frontend/backend origin is configured.
  for (const area of ['availability', 'version']) {
    if (existsSync(join(root, `src/app/api/management/agenda/${area}/route.ts`))) {
      const file = join(target, `src/app/api/agenda/${area}/route.ts`);
      mkdirSync(join(target, `src/app/api/agenda/${area}`), { recursive: true });
      writeFileSync(file, `export { dynamic, GET } from "@/app/api/management/agenda/${area}/route";\n`);
    }
  }
  if (existsSync(join(root, 'src/app/api/management/tv/pulse/route.ts'))) {
    writeFileSync(join(target, 'src/app/api/manual-upcoming-matches/route.ts'), 'export { dynamic, GET } from "@/app/api/management/tv/pulse/route";\n');
  }
  if (existsSync(join(root, 'src/lib/backend/services/portal-comandas-live.ts'))) {
    writeFileSync(join(target, 'src/app/api/portal/comandas/route.ts'), 'export { dynamic, GET } from "@/lib/backend/services/portal-comandas-live";\n');
  }
  const tsconfig = JSON.parse(readFileSync(join(root, 'tsconfig.json'), 'utf8'));
  // Bind shared authorization policies to local backend session implementations.
  // The web target keeps its HTTP facades; API guards must never call those facades.
  tsconfig.compilerOptions.paths = {
    '@/lib/auth/session': [relative(target, join(root, 'src/lib/backend/services/management-session.ts'))],
    '@/lib/auth/player-session': [relative(target, join(root, 'src/lib/backend/services/player-session.ts'))],
    '@/*': [relative(target, join(root, 'src/*'))],
  };
  tsconfig.compilerOptions.incremental = false;
  tsconfig.include = ['next-env.d.ts', 'src/**/*.ts', '.next/types/**/*.ts', relative(target, join(root, 'src/**/*.d.ts'))];
  tsconfig.exclude = ['node_modules'];
  writeFileSync(join(target, 'tsconfig.json'), JSON.stringify(tsconfig, null, 2));
  writeFileSync(join(target, 'package.json'), JSON.stringify({ name: 'vx4-backend', private: true, version: '0.1.0' }));
  const configuration = `import base from '../../next.config.mjs';\nexport default {...base,outputFileTracingRoot:${JSON.stringify(root)},experimental:{...base.experimental,externalDir:true}};\n`;
  writeFileSync(join(target, 'next.config.mjs'), configuration);
  return target;
}

export function backendServerEntry(entry) {
  return `const path = require('node:path');
const { installNativeHttpWrapper } = require('./scripts/lib/native-http-wrapper.cjs');
const { productionAuditHandler } = require('./scripts/request-audit.cjs');
const { backendOnlyHandler } = require('./scripts/lib/backend-boundary.cjs');
const entry = path.resolve(__dirname, ${JSON.stringify(entry)});
installNativeHttpWrapper(handle => backendOnlyHandler(productionAuditHandler(handle, path.dirname(entry))));
require(entry);
`;
}

export function recordBackendBuild(root, target) {
  const standalone = join(target, '.next/standalone');
  const project = relative(root, target).split('\\').join('/');
  if (!/^\.service-build\/backend-[A-Za-z0-9]+$/.test(project)) throw Error('Invalid backend artifact directory.');
  const entry = project + '/server.js';
  if (!existsSync(join(standalone, entry))) throw Error('Native backend standalone entry missing.');
  const source = dirname(dirname(fileURLToPath(import.meta.url)));
  mkdirSync(join(standalone,'scripts/lib'),{recursive:true});
  cpSync(join(source,'request-audit.cjs'),join(standalone,'scripts/request-audit.cjs'));
  for (const file of ['native-http-wrapper.cjs','backend-boundary.cjs','http-audit-context.cjs','frontend-audit-records.cjs','frontend-audit-signature.cjs']) cpSync(join(source,'lib',file),join(standalone,'scripts/lib',file));
  writeFileSync(join(standalone, 'server.js'), backendServerEntry(entry));
  writeFileSync(join(root, '.service-build/backend.json'), JSON.stringify({ version: 1, directory: relative(root, target) }));
}

export function readBackendBuild(root) {
  const value = JSON.parse(readFileSync(join(root, '.service-build/backend.json'), 'utf8'));
  if (value.version !== 1 || typeof value.directory !== 'string' || !/^\.service-build\/backend-[a-zA-Z0-9]+$/.test(value.directory)) {
    throw new Error('Invalid backend build manifest.');
  }
  return resolve(root, value.directory);
}

export function backendRuntimeDirectories(target, volumeMountPath) {
  const name=basename(target);
  if(!/^backend-[A-Za-z0-9]+$/.test(name))throw Error('Invalid backend runtime directory.');
  const native=join(target,'.next/standalone/.service-build',name);
  const paths=['.next/cache','.next/server/route-cache'].map(path=>join(native,path));
  if(volumeMountPath?.trim()){
    if(!isAbsolute(volumeMountPath.trim()) || resolve(volumeMountPath.trim())===resolve('/'))throw Error('Invalid uploads volume directory.');
    paths.push(resolve(volumeMountPath.trim()));
  }
  return paths;
}
