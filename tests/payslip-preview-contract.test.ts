import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {allowedFrontendOrigin} from '../src/lib/backend/origin-policy';
import {readBoundedMultipart} from '../src/lib/http/multipart-body';
import {RequestBodyTooLargeError} from '../src/lib/http/json-body';
import {parsePayslipText} from '../src/lib/finance/payslip-import';
import {payslipPreviewOutcomeSchema} from '../src/lib/backend/contracts/payslip-preview';
const text='Nome: Funcionário Exemplo\nCompetencia: 11/2026\nSalario Base 2.000,00\nTotal de Proventos 2.450,00\nTotal de Descontos 350,00\nValor Liquido 2.100,00';
function load(file:string,deps:Record<string,unknown>,globals:Record<string,unknown>={}) {
 const exports:any={};vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,Error,File,FormData,URL,Response,AbortSignal,...globals,require:(name:string)=>{assert.ok(name in deps,name);return deps[name];}});return exports;
}
test('payslip API checks permission/origin before reading multipart, rejects caller authority and bounds chunked files',async()=>{
 let allowed=false,calls=0,broken=false;
 const route=load('src/app/api/management/finance/payslip-preview/route.ts',{
  'next/server':{NextResponse:{json:Response.json}},'@/lib/backend/services/management-session':{requireArenaAccess:async()=>({arenaId:'own',arenaRole:'STAFF',systemRole:'USER',editPermissions:[]})},
  '@/lib/permissions':{canPerformPermission:(key:string)=>{assert.equal(key,'finance:payable:create');return allowed;}},'@/lib/backend/origin-policy':{allowedFrontendOrigin},'@/lib/http/multipart-body':{readBoundedMultipart},'@/lib/http/json-body':{RequestBodyTooLargeError},
  '@/lib/backend/services/payslip-preview':{previewPayslipAction:async(form:FormData)=>{calls++;if(broken)throw Error('private file path and provider secret');return{draft:parsePayslipText(await (form.get('file') as File).text())};}},'@/lib/backend/contracts/payslip-preview':{payslipPreviewOutcomeSchema},
 },{process:{env:{VX4_FRONTEND_ORIGINS:'["https://frontend.test"]'}}});
 const request=(form:FormData,query='',origin='https://frontend.test')=>{const r=new Request('https://backend.test/api/management/finance/payslip-preview'+query,{method:'POST',headers:{origin},body:form});return Object.assign(r,{nextUrl:new URL(r.url)});};
 const form=()=>{const f=new FormData();f.set('file',new File([text],'holerite.txt'));return f;};
 let r=request(form());assert.equal((await route.POST(r)).status,403);assert.equal(r.bodyUsed,false);assert.equal(calls,0);
 allowed=true;r=request(form(),'','https://attacker.test');assert.equal((await route.POST(r)).status,403);assert.equal(r.bodyUsed,false);
 r=request(form(),'?arenaId=foreign');assert.equal((await route.POST(r)).status,400);assert.equal(r.bodyUsed,false);
 const forged=form();forged.set('arenaId','foreign');assert.equal((await route.POST(request(forged))).status,400);
 const duplicate=form();duplicate.append('file',new File([text],'second.txt'));assert.equal((await route.POST(request(duplicate))).status,400);
 const oversized=new FormData();oversized.set('file',new File([new Uint8Array(6*1024*1024)],'large.pdf'));assert.equal((await route.POST(request(oversized))).status,413);assert.equal(calls,0);
 const response=await route.POST(request(form()));assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');assert.equal(response.headers.get('vary'),'Cookie');const body=await response.json();assert.equal(body.draft.netCents,210000);assert.equal(body.draft.amounts.discountCents,35000);assert.equal(calls,1);
 broken=true;const failure=await route.POST(request(form()));assert.equal(failure.status,503);assert.doesNotMatch(await failure.text(),/private|provider|secret/);
});
test('payslip transport sends only the file with session and browser origin, validates output and never parses locally',async()=>{
 let calls=0;
 const client=load('src/lib/backend/payslip-preview-client.ts',{'server-only':{},'next/headers':{headers:async()=>new Headers({origin:'https://frontend.test'})},'@/lib/backend/http-client':{backendOrigin:(value:string)=>new URL(value)},'@/lib/backend/management-context-client':{managementCookieHeader:async()=>'session=fixture'},'@/lib/backend/contracts/payslip-preview':{payslipPreviewOutcomeSchema}},{Headers,fetch:async(url:URL,options:any)=>{calls++;assert.equal(url.href,'https://backend.test/api/management/finance/payslip-preview');assert.equal(options.headers.cookie,'session=fixture');assert.equal(options.headers.origin,'https://frontend.test');assert.equal(options.headers['Content-Type'],undefined);assert.equal(options.redirect,'error');assert.deepEqual([...options.body.keys()],['file']);assert.equal(await options.body.get('file').text(),text);return Response.json({draft:parsePayslipText(text)});}});
 const f=new FormData();f.set('file',new File([text],'holerite.txt'));assert.equal((await client.remotePayslipPreview('https://backend.test',f)).draft.netCents,210000);assert.equal(calls,1);
 f.set('arenaId','foreign');assert.ok((await client.remotePayslipPreview('https://backend.test',f)).error);assert.equal(calls,1);
 assert.equal(payslipPreviewOutcomeSchema.safeParse({draft:parsePayslipText(text),privateToken:'secret'}).success,false);
});
