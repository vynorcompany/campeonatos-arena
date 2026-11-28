import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {withBackendOrigin} from './helpers/backend-origin';

function load(file:string,dependencies:Record<string,unknown>,env:Record<string,string|undefined>={}) {
 const exports:any={};
 vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,withBackendOrigin({
  exports,Error,FormData,process:{env},require:(name:string)=>{if(name==='server-only')return {};assert.ok(name in dependencies,`Unexpected dependency: ${name}`);return dependencies[name];},
 }));
 return exports;
}
test('frontend origin guard rejects absent, credential-bearing and non-root destinations',()=>{
 for(const value of [undefined,'','https://user:password@backend.test','https://backend.test/private','https://backend.test?secret=x','file:///private']) {
  const context=withBackendOrigin({process:{env:{VX4_BACKEND_ORIGIN:value}},require:()=>{throw Error('Unexpected fallback');}});
  const guard=context.require('@/lib/backend/required-origin') as {requiredBackendOrigin:()=>string};
  assert.throws(()=>guard.requiredBackendOrigin());
 }
 const context=withBackendOrigin({process:{env:{VX4_BACKEND_ORIGIN:'http://backend.internal:3000/'}},require:()=>{throw Error('Unexpected fallback');}});
 assert.equal((context.require('@/lib/backend/required-origin') as {requiredBackendOrigin:()=>string}).requiredBackendOrigin(),'http://backend.internal:3000');
});
test('management login without backend configuration refuses access without transport, redirects or private imports',async()=>{
 let calls=0;
 const actions=load('src/lib/auth/actions.ts',{
  'next/navigation':{redirect:()=>{calls++;throw Error('Unexpected redirect');}},
  '@/lib/auth/session':{getAuthContext:async()=>null},
  '@/lib/backend/management-auth-client':{remoteManagementAuthentication:async()=>{calls++;throw Error('Unexpected request');}},
 });
 const form=new FormData();form.set('email','synthetic@example.test');form.set('password','synthetic-test-password');
 const result=await actions.loginAction({error:null},form);
 assert.equal(result.error,'Não foi possível validar o acesso. Tente novamente.');assert.equal(calls,0);
});
test('frontend facades using the mandatory origin guard contain no private-service imports',()=>{
 const files=(directory:string):string[]=>readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(path.join(directory,entry.name)):entry.name.endsWith('.ts')?[path.join(directory,entry.name)]:[]);
 const facades=files('src/lib').filter(file=>readFileSync(file,'utf8').includes('from "@/lib/backend/required-origin"'));
 assert.ok(facades.length>0);
 for(const file of facades) {
  const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
  function visit(node:ts.Node) {
   if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node)) {
    const target=node.moduleSpecifier;if(target&&ts.isStringLiteral(target))assert.ok(!target.text.includes('/backend/services/'),file);
   }
   if(ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword) {
    const target=node.arguments[0];if(target&&ts.isStringLiteral(target))assert.ok(!target.text.includes('/backend/services/'),file);
   }
   ts.forEachChild(node,visit);
  }visit(source);
 }
});
