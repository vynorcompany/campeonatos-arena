import {execFileSync} from 'node:child_process';
import {resolve,join,relative} from 'node:path';
import {readdirSync} from 'node:fs';
import {prepareFrontendBuild} from './lib/frontend-build.mjs';
import {frontendEnvironment} from './lib/frontend-environment.mjs';
import {auditFrontendImports} from './lib/frontend-import-boundary.mjs';
import {prepareFrontendStandalone} from './lib/frontend-standalone.mjs';
import {recordFrontendBuild} from './lib/frontend-artifact.mjs';

const root=resolve('.'),target=prepareFrontendBuild(root),api=join(target,'src/app/api');
const additionalRoots=readdirSync(api,{recursive:true}).filter(name=>name.endsWith('route.ts')).map(name=>join(api,name));
const report=auditFrontendImports(root,{additionalRoots});
if(report.violations.length)throw Error('Frontend dependency boundary failed.');
const environment=frontendEnvironment(process.env);
execFileSync(process.execPath,['node_modules/next/dist/bin/next','build',target],{stdio:'inherit',env:environment});
prepareFrontendStandalone(root,target);
recordFrontendBuild(root,target);
console.log('VX4 frontend gateway build completed:',relative(root,target));
