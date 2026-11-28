import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import {frontendEnvironment} from './frontend-environment.mjs';
const require=createRequire(import.meta.url);
const {createAuditSigner}=require('./frontend-audit-signature.cjs');
const {createRemoteAuditedHandler}=require('./frontend-request-audit.cjs');
const {installNativeHttpWrapper}=require('./native-http-wrapper.cjs');

/** Validate private service identity before starting Next, then remove it from process.env. */
export function configureFrontendRuntime(source,manifest) {
 const signer=createAuditSigner(source.VX4_FRONTEND_AUDIT_KEY_ID,source.VX4_FRONTEND_AUDIT_PRIVATE_KEY);
 const environment=frontendEnvironment(source);
 const cookieNames=[environment.SESSION_COOKIE_NAME||'padel_session',environment.ARENA_COOKIE_NAME||'padel_arena','arena_player_session'];
 return {environment,wrap:handle=>createRemoteAuditedHandler(handle,{origin:environment.VX4_BACKEND_ORIGIN,signer,manifest,cookieNames})};
}

export function startFrontendRuntime(directory) {
 const descriptor=JSON.parse(readFileSync(resolve(directory,'frontend-runtime.json'),'utf8'));
 if(descriptor.version!==1 || !/^\.service-build\/frontend-[A-Za-z0-9]+\/server\.js$/.test(descriptor.entry))throw Error('Invalid frontend runtime artifact');
 const entry=resolve(directory,descriptor.entry);
 const manifest=JSON.parse(readFileSync(resolve(dirname(entry),'.next/server/server-reference-manifest.json'),'utf8'));
 const {environment,wrap}=configureFrontendRuntime(process.env,manifest);
 for(const name of Object.keys(process.env))if(!Object.hasOwn(environment,name))delete process.env[name];
 Object.assign(process.env,environment);
 installNativeHttpWrapper(wrap);
 require(entry);
}
