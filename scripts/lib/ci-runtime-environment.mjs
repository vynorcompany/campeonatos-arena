import {runtimeEnvironment} from '../runtime-server.mjs';
import {frontendEnvironment} from './frontend-environment.mjs';
import {generateKeyPairSync} from 'node:crypto';

/** Restricted roles for the disposable integration environment, never production. */
export function ciRuntimeEnvironments(source) {
 const url=new URL(source.DATABASE_URL || 'http://invalid');
 if((source.GITHUB_ACTIONS!=='true' && source.ARENA_VISUAL_LOCAL!=='true') ||
    url.hostname!=='127.0.0.1' || url.port!=='55433' || url.pathname!=='/arena_goal' || url.username!=='postgres') {
  throw new Error('Disposable local CI database required.');
 }
 const port=Number(source.PORT || 3011);
 if(!Number.isSafeInteger(port) || port<1 || port>65535 || port===3013)throw new Error('Invalid CI frontend port.');
 url.username='arena_runtime';url.password='fixture';url.searchParams.set('connection_limit','8');
 const base=runtimeEnvironment({...source,APP_DATABASE_URL:url.toString(),PORT:String(port)});
 base.HOSTNAME='127.0.0.1';base.NODE_ENV='production';
 for(const key of ['ARENA_GOAL_TEST_DATABASE_URL','ARENA_GOAL_TEST_SESSION_TOKEN'])delete base[key];
 const identity=generateKeyPairSync('ed25519');
 const frontend=frontendEnvironment({...base,VX4_BACKEND_ORIGIN:'http://127.0.0.1:3013'});
 frontend.VX4_FRONTEND_AUDIT_KEY_ID='ci';
 frontend.VX4_FRONTEND_AUDIT_PRIVATE_KEY=identity.privateKey.export({format:'der',type:'pkcs8'}).toString('base64');
 return {
  frontend:{...frontend,VX4_BACKEND_ORIGIN:'http://127.0.0.1:3013'},
  backend:{...runtimeEnvironment({...base,PORT:'3013'}),VX4_FRONTEND_AUDIT_PUBLIC_KEYS:JSON.stringify({ci:identity.publicKey.export({format:'der',type:'spki'}).toString('base64')}),HOSTNAME:'127.0.0.1',VX4_BACKEND_ORIGIN:'http://127.0.0.1:9',VX4_FRONTEND_ORIGINS:JSON.stringify([`http://127.0.0.1:${port}`])},
 };
}
