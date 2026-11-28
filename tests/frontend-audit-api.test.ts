import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import {frontendAuditInputSchema} from '../src/lib/backend/contracts/frontend-audit';
import {readBoundedBytes,RequestBodyTooLargeError} from '../src/lib/http/json-body';
const {createAuditSigner,createAuditVerifier}=createRequire(import.meta.url)('../scripts/lib/frontend-audit-signature.cjs');

test('internal audit authenticates exact raw bytes before persistence and rejects authority fields, replay conflicts and oversized messages',async()=>{
 const pair=generateKeyPairSync('ed25519'),sign=createAuditSigner('fixture',pair.privateKey.export({format:'der',type:'pkcs8'}).toString('base64'));
 let calls=0,conflict=false,broken=false;
 class FrontendAuditConflict extends Error {}
 const exports:any={},environment={VX4_FRONTEND_AUDIT_PUBLIC_KEYS:JSON.stringify({fixture:pair.publicKey.export({format:'der',type:'spki'}).toString('base64')})};
 const dependencies:Record<string,unknown>={
  'next/server':{NextResponse:{json:Response.json}},'@/lib/backend/contracts/frontend-audit':{frontendAuditInputSchema},'@/lib/http/json-body':{readBoundedBytes,RequestBodyTooLargeError},
  '@/lib/backend/services/frontend-audit':{createAuditVerifier,FrontendAuditConflict,productionAuditDatabases:()=>({}),createFrontendAuditRecorder:()=>async(input:any,keyId:string,headers:Headers)=>{calls++;assert.equal(input.requestId,id);assert.equal(keyId,'fixture');assert.equal(headers.get('cookie'),'session=fixture');if(conflict)throw new FrontendAuditConflict();if(broken)throw Error('private SQL and credential');}},
 };
 vm.runInNewContext(ts.transpileModule(readFileSync('src/app/api/internal/frontend-audit/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,process:{env:environment},TextDecoder,Error,require:(name:string)=>{assert.ok(name in dependencies,name);return dependencies[name];}});
 const id=randomUUID(),payload={requestId:id,stage:'REQUESTED',method:'GET',path:'/portal',operation:'PAGE_VIEW',publicAction:true};
 const request=(value:unknown,signed=true,query='')=>{const body=typeof value==='string'?value:JSON.stringify(value),headers=new Headers({cookie:'session=fixture','content-type':'application/json'});if(signed)for(const [name,value] of Object.entries(sign(Buffer.from(body),headers)))headers.set(name,value as string);const r=new Request('https://backend.test/api/internal/frontend-audit'+query,{method:'POST',headers,body});return Object.assign(r,{nextUrl:new URL(r.url)});};
 const unsigned=request(payload,false);assert.equal((await exports.POST(unsigned)).status,403);assert.equal(unsigned.bodyUsed,false);assert.equal(calls,0);
 assert.equal((await exports.POST(request({...payload,actorId:'forged-user'}))).status,400);assert.equal(calls,0);
 assert.equal((await exports.POST(request(payload,true,'?arenaId=forged'))).status,400);
 const tampered=request(payload);tampered.headers.set('cookie','session=other');assert.equal((await exports.POST(tampered)).status,403);assert.equal(calls,0);
 assert.equal((await exports.POST(request('x'.repeat(65537)))).status,413);assert.equal(calls,0);
 const ok=await exports.POST(request(payload));assert.equal(ok.status,200);assert.deepEqual(await ok.json(),{recorded:true,requestId:id});assert.equal(ok.headers.get('cache-control'),'private, no-store');
 conflict=true;assert.equal((await exports.POST(request(payload))).status,409);conflict=false;broken=true;const failure=await exports.POST(request(payload));assert.equal(failure.status,503);assert.doesNotMatch(await failure.text(),/private SQL|credential/);
});
