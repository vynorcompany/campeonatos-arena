import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
// @ts-expect-error Shared deployment module.
import {prepareFrontendBuild} from '../scripts/lib/frontend-build.mjs';

test('frontend route tree contains pages and a gateway, never private API source or environment files',()=>{
 const root=mkdtempSync(join(tmpdir(),'vx4-frontend-contract-'));
 for(const path of ['src/app/portal','src/app/api/secret','src/app/api/version','src/app/api/agenda/version'])mkdirSync(join(root,path),{recursive:true});
 writeFileSync(join(root,'src/app/portal/page.tsx'),'export default function Page(){return "Portal"}');
 writeFileSync(join(root,'src/app/api/secret/route.ts'),'private provider and database fixture');
 writeFileSync(join(root,'src/app/api/agenda/version/route.ts'),'export {forwardAgendaQuery} from "@/lib/backend/agenda-query-gateway";');
 writeFileSync(join(root,'src/app/api/version/route.ts'),'export const GET = () => Response.json({revision:process.env.RAILWAY_GIT_COMMIT_SHA});');
 writeFileSync(join(root,'src/instrumentation.ts'),'export async function register(){}');
 writeFileSync(join(root,'.env'),'PRIVATE_SECRET=must-not-copy');
 writeFileSync(join(root,'tsconfig.json'),JSON.stringify({compilerOptions:{paths:{'@/private':['secret']}}}));
 const target=prepareFrontendBuild(root);
 assert.equal(existsSync(join(target,'src/app/portal/page.tsx')),true);
 assert.equal(existsSync(join(target,'src/app/api/secret')),false);
 assert.equal(existsSync(join(target,'.env')),false);
 assert.match(readFileSync(join(target,'src/app/api/version/route.ts'),'utf8'),/RAILWAY_GIT_COMMIT_SHA/);
 assert.doesNotMatch(readFileSync(join(target,'src/app/api/version/route.ts'),'utf8'),/forwardBackendApi/);
 assert.match(readFileSync(join(target,'src/app/api/[...path]/route.ts'),'utf8'),/forwardBackendApi as POST/);
 assert.match(readFileSync(join(target,'src/app/api/agenda/version/route.ts'),'utf8'),/forwardAgendaQuery/);
 assert.equal(readFileSync(join(target,'src/instrumentation.ts'),'utf8'),'export async function register(){}');
 const config=JSON.parse(readFileSync(join(target,'tsconfig.json'),'utf8'));
 assert.deepEqual(Object.keys(config.compilerOptions.paths),['@/*']);
 assert.equal(config.compilerOptions.incremental,false);
});
