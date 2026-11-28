import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
// @ts-expect-error Shared source-audit module.
import {auditFrontendImports} from '../scripts/lib/frontend-import-boundary.mjs';

test('frontend source graph has no reachable database, provider credentials or opaque imports',()=>{
 const report=auditFrontendImports();assert.ok(report.rootCount>0);assert.ok(report.moduleCount>=report.rootCount);assert.deepEqual(report.violations,[]);
});
test('source audit distinguishes type-only contracts and backend routes from runtime database dependencies',()=>{
 const root=mkdtempSync(join(tmpdir(),'frontend-boundary-'));
 for(const directory of ['src/app/api/private','src/lib'])mkdirSync(join(root,directory),{recursive:true});
 writeFileSync(join(root,'tsconfig.json'),JSON.stringify({compilerOptions:{baseUrl:'.',paths:{'@/*':['src/*']}}}));
 writeFileSync(join(root,'src/lib/prisma.ts'),'export type Model = {id:string}; export const database = "private";');
 writeFileSync(join(root,'src/app/api/private/route.ts'),'import {database} from "@/lib/prisma";');
 writeFileSync(join(root,'src/app/page.tsx'),'import type {Model} from "@/lib/prisma"; export const page:Model={id:"public"};');
 assert.deepEqual(auditFrontendImports(root).violations,[]);
 writeFileSync(join(root,'src/app/page.tsx'),'import {database} from "@/lib/prisma"; import {PrismaClient} from "@prisma/client"; const token=process.env["RESEND_API_KEY"];');
 const violations=auditFrontendImports(root).violations;
 assert.ok(violations.some((v:any)=>v.kind==='private-module'&&v.path.join(' > ')==='src/app/page.tsx > src/lib/prisma.ts'));
 assert.ok(violations.some((v:any)=>v.kind==='private-package'&&v.specifier==='@prisma/client'));
 assert.ok(violations.some((v:any)=>v.kind==='private-environment'&&v.name==='RESEND_API_KEY'));
 writeFileSync(join(root,'src/app/page.tsx'),'export const load=(name:string)=>import(name);');
 assert.ok(auditFrontendImports(root).violations.some((v:any)=>v.kind==='opaque-import'));
 writeFileSync(join(root,'src/app/page.tsx'),'export const page="public";');
 assert.ok(auditFrontendImports(root,{additionalRoots:[join(root,'src/app/api/private/route.ts')]}).violations.some((v:any)=>v.kind==='private-module'));
 writeFileSync(join(root,'src/app/page.tsx'),'import "@prisma/client/runtime/library";');
 assert.ok(auditFrontendImports(root).violations.some((v:any)=>v.kind==='private-package'&&v.specifier==='@prisma/client/runtime/library'));
});
