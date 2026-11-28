import {execFileSync} from 'node:child_process';
import {ciRuntimeEnvironments} from './lib/ci-runtime-environment.mjs';

// CI browser tests exercise the independent API, not a local domain fallback.
// Build the API before Next generates frontend types and standalone traces.
if(process.env.GITHUB_ACTIONS==='true') {
 execFileSync(process.execPath,['scripts/build-backend.mjs'],{stdio:'inherit',env:ciRuntimeEnvironments(process.env).backend});
} else {
 execFileSync(process.execPath,['node_modules/prisma/build/index.js','generate'],{stdio:'inherit'});
}
const webEnvironment=process.env.GITHUB_ACTIONS==='true'?ciRuntimeEnvironments(process.env).frontend:process.env;
execFileSync(process.execPath,['node_modules/next/dist/bin/next','build'],{stdio:'inherit',env:webEnvironment});
execFileSync(process.execPath,['scripts/prepare-standalone.mjs'],{stdio:'inherit'});
