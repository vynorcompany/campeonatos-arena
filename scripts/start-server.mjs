if (process.env.GITHUB_ACTIONS === 'true') await import('./start-isolated-ci.mjs');
else {
 const role=process.env.VX4_SERVICE_ROLE || 'frontend';
 if(!['frontend','backend'].includes(role))throw Error('Invalid VX4 service role.');
 await import(role==='backend'?'./runtime-backend.mjs':'./runtime-frontend.mjs');
}
