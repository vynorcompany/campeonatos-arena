import {execFileSync} from 'node:child_process';
import {ciRuntimeEnvironments} from './lib/ci-runtime-environment.mjs';

const role=process.env.VX4_SERVICE_ROLE || 'frontend';
if(!['frontend','backend'].includes(role))throw Error('Invalid VX4 service role.');
// Build both artifacts for integration; production services build only their role.
if(process.env.GITHUB_ACTIONS==='true') {
 const environments=ciRuntimeEnvironments(process.env);
 execFileSync(process.execPath,['scripts/build-backend.mjs'],{stdio:'inherit',env:environments.backend});
 execFileSync(process.execPath,['scripts/build-frontend.mjs'],{stdio:'inherit',env:environments.frontend});
} else {
 execFileSync(process.execPath,[role==='backend'?'scripts/build-backend.mjs':'scripts/build-frontend.mjs'],{stdio:'inherit'});
}
