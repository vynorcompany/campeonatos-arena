import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
// @ts-expect-error Shared executable deployment module.
import {ciRuntimeEnvironments} from '../scripts/lib/ci-runtime-environment.mjs';

const source={GITHUB_ACTIONS:'true',DATABASE_URL:'postgresql://postgres@127.0.0.1:55433/arena_goal?schema=public',DIRECT_URL:'postgresql://postgres@127.0.0.1:55433/arena_goal',ARENA_GOAL_TEST_DATABASE_URL:'private-test-database',ARENA_GOAL_TEST_SESSION_TOKEN:'private-test-session'};
test('split CI runtime derives restricted roles and binds browser origin and backend independently',()=>{
 const {frontend,backend}=ciRuntimeEnvironments({...source,VX4_BACKEND_ORIGIN:'https://forged.invalid',VX4_FRONTEND_ORIGINS:'["https://forged.invalid"]'});
 assert.equal(frontend.PORT,'3011');assert.equal(backend.PORT,'3013');assert.equal(frontend.VX4_BACKEND_ORIGIN,'http://127.0.0.1:3013');assert.equal(backend.VX4_BACKEND_ORIGIN,'http://127.0.0.1:9');assert.deepEqual(JSON.parse(backend.VX4_FRONTEND_ORIGINS),['http://127.0.0.1:3011']);
 for(const env of [backend]) {
  assert.equal(new URL(env.DATABASE_URL).username,'arena_runtime');assert.equal(new URL(env.AUTH_DATABASE_URL).username,'arena_auth');assert.equal(new URL(env.AGENCY_DATABASE_URL).username,'arena_agency');assert.equal(env.HOSTNAME,'127.0.0.1');assert.equal(env.NODE_ENV,'production');
  for(const key of ['DIRECT_URL','ARENA_GOAL_TEST_DATABASE_URL','ARENA_GOAL_TEST_SESSION_TOKEN'])assert.equal(key in env,false);
 }
 for(const key of ['DATABASE_URL','APP_DATABASE_URL','AUTH_DATABASE_URL','AGENCY_DATABASE_URL','DIRECT_URL','ARENA_GOAL_TEST_DATABASE_URL','ARENA_GOAL_TEST_SESSION_TOKEN'])assert.equal(key in frontend,false);
 assert.ok(frontend.VX4_FRONTEND_AUDIT_PRIVATE_KEY);assert.equal('VX4_FRONTEND_AUDIT_PRIVATE_KEY' in backend,false);assert.ok(backend.VX4_FRONTEND_AUDIT_PUBLIC_KEYS);
 assert.equal(ciRuntimeEnvironments({...source,PORT:'3014'}).backend.VX4_FRONTEND_ORIGINS,'["http://127.0.0.1:3014"]');
});
test('split CI runtime refuses production databases, collisions and invalid ports',()=>{
 for(const extra of [{GITHUB_ACTIONS:'false'},{DATABASE_URL:'postgresql://postgres@production.test:55433/arena_goal'},{DATABASE_URL:'postgresql://postgres@127.0.0.1:5432/arena_goal'},{DATABASE_URL:'postgresql://postgres@127.0.0.1:55433/production'},{DATABASE_URL:'postgresql://arena_runtime@127.0.0.1:55433/arena_goal'},{PORT:'3013'},{PORT:'65536'},{PORT:'0'},{PORT:'not-a-port'}])assert.throws(()=>ciRuntimeEnvironments({...source,...extra}));
 const build=readFileSync('scripts/build-web.mjs','utf8');assert.ok(build.indexOf('scripts/build-backend.mjs')<build.indexOf('scripts/build-frontend.mjs'));
 assert.equal(JSON.parse(readFileSync('package.json','utf8')).scripts.build,'node scripts/build-web.mjs');
});
