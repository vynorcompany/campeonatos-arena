import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error Shared deployment module.
import {frontendEnvironment,frontendApplicationKeys} from '../scripts/lib/frontend-environment.mjs';
// @ts-expect-error Shared source audit.
import {auditFrontendImports} from '../scripts/lib/frontend-import-boundary.mjs';
import {portalPwaEnabled} from '../src/lib/portal/pwa-policy';

test('frontend preserves the explicit portal installation setting without enabling it by default',()=>{
 const source={VX4_BACKEND_ORIGIN:'https://backend.example.test'};
 assert.equal(portalPwaEnabled(frontendEnvironment(source)),false);
 assert.equal(portalPwaEnabled(frontendEnvironment({...source,PORTAL_PWA_ENABLED:'true'})),true);
 assert.equal(portalPwaEnabled(frontendEnvironment({...source,PORTAL_PWA_ENABLED:'false'})),false);
});

test('frontend environment includes its declared configuration and OS certificate support, never database/provider credentials',()=>{
 const environment=frontendEnvironment({VX4_BACKEND_ORIGIN:'https://backend.example.test',APP_URL:'https://frontend.example.test',PORT:'3011',HOSTNAME:'127.0.0.1',PATH:'/bin',SSL_CERT_FILE:'/etc/ssl/certs/ca-certificates.crt',SESSION_COOKIE_NAME:'session',ARENA_COOKIE_NAME:'arena',DATABASE_URL:'private-database',AUTH_DATABASE_URL:'private-auth',APP_DATABASE_URL:'private-runtime',RESEND_API_KEY:'private-mail',CRON_SECRET:'private-jobs',EVOLUTION_API_KEY:'private-whatsapp',R2_SECRET_ACCESS_KEY:'private-uploads',UNKNOWN_FUTURE_CREDENTIAL:'private-future',NODE_OPTIONS:'--require private-code'});
 assert.equal(environment.VX4_BACKEND_ORIGIN,'https://backend.example.test');assert.equal(environment.PORT,'3011');assert.equal(environment.HOSTNAME,'127.0.0.1');assert.equal(environment.SESSION_COOKIE_NAME,'session');assert.equal(environment.ARENA_COOKIE_NAME,'arena');assert.equal(environment.SSL_CERT_FILE,'/etc/ssl/certs/ca-certificates.crt');
 assert.doesNotMatch(JSON.stringify(environment),/private-|DATABASE|SECRET|API_KEY|NODE_OPTIONS/);
 for(const key of auditFrontendImports().environmentNames)assert.ok(frontendApplicationKeys.includes(key),`Undeclared frontend configuration: ${key}`);
});
test('frontend refuses missing or unsafe backend origins and invalid ports before starting',()=>{
 for(const origin of [undefined,'file:///private','https://user:password@backend.test','https://backend.test/path','https://backend.test?token=x'])assert.throws(()=>frontendEnvironment({VX4_BACKEND_ORIGIN:origin}));
 for(const port of ['0','65536','NaN','1.5'])assert.throws(()=>frontendEnvironment({VX4_BACKEND_ORIGIN:'https://backend.test',PORT:port}));
});
