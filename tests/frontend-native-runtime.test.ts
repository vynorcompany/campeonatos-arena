import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
// @ts-expect-error Shared runtime module.
import {configureFrontendRuntime} from '../scripts/lib/frontend-native-runtime.mjs';

test('native frontend requires its own signing identity and discards database and provider credentials',()=>{
 const pair=generateKeyPairSync('ed25519');
 const source={VX4_BACKEND_ORIGIN:'http://backend.test',PORT:'3011',VX4_FRONTEND_AUDIT_KEY_ID:'frontend',VX4_FRONTEND_AUDIT_PRIVATE_KEY:pair.privateKey.export({format:'der',type:'pkcs8'}).toString('base64'),DATABASE_URL:'private-database',RESEND_API_KEY:'private-provider',NODE_OPTIONS:'private-preload'};
 const runtime=configureFrontendRuntime(source,{});
 assert.equal(typeof runtime.wrap,'function');assert.equal(runtime.environment.VX4_BACKEND_ORIGIN,'http://backend.test');
 for(const name of ['DATABASE_URL','RESEND_API_KEY','NODE_OPTIONS','VX4_FRONTEND_AUDIT_KEY_ID','VX4_FRONTEND_AUDIT_PRIVATE_KEY'])assert.equal(Object.hasOwn(runtime.environment,name),false);
 assert.throws(()=>configureFrontendRuntime({...source,VX4_FRONTEND_AUDIT_PRIVATE_KEY:''},{}),/Invalid audit key/);
 assert.throws(()=>configureFrontendRuntime({...source,VX4_BACKEND_ORIGIN:''},{}),/obrigatória/);
});
