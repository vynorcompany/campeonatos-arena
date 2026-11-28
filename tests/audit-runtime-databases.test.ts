import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../scripts/request-audit.cjs',import.meta.url),'utf8');
const factory=code.slice(code.indexOf('function productionAuditDatabases()'),code.indexOf('\nfunction productionAuditHandler'));

test('audit runtime refuses privileged or missing database identities before constructing any client',()=>{
 for(const env of [{},{APP_DATABASE_URL:'postgresql://postgres:private@db/arena',AUTH_DATABASE_URL:'postgresql://arena_auth:private@db/arena'},{APP_DATABASE_URL:'postgresql://arena_runtime:private@db/arena',AUTH_DATABASE_URL:'postgresql://postgres:private@db/arena'}]){
  let constructed=0;const context:any={URL,Symbol,process:{env},require:()=>({PrismaClient:class{constructor(){constructed++;}}})};
  vm.runInNewContext(factory+';this.create=productionAuditDatabases;',context);
  assert.throws(()=>context.create(),/conexões restritas/);assert.equal(constructed,0);
 }
});

test('audit runtime caches only the two explicitly restricted clients',()=>{
 const env={APP_DATABASE_URL:'postgresql://arena_runtime:fixture@db/arena',AUTH_DATABASE_URL:'postgresql://arena_auth:fixture@db/arena',DATABASE_URL:'postgresql://postgres:never-use@db/arena'},urls:string[]=[];
 const context:any={URL,Symbol,process:{env},require:(name:string)=>{assert.equal(name,'@prisma/client');return{PrismaClient:class{constructor(options:any){urls.push(options.datasources.db.url);}}};}};
 vm.runInNewContext(factory+';this.create=productionAuditDatabases;',context);
 const first=context.create(),second=context.create();assert.equal(first,second);assert.deepEqual(urls,[env.APP_DATABASE_URL,env.AUTH_DATABASE_URL]);
});
