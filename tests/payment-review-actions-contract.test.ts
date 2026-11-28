import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as contract from '../src/lib/backend/contracts/payment-review-actions';
import * as permissions from '../src/lib/permissions';
import {allowedFrontendOrigin} from '../src/lib/backend/origin-policy';

function load(path:string,deps:Record<string,unknown>,globals:Record<string,unknown>={}) {
 const exports:any={};
 vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,Error,...globals,require:(name:string)=>{if(name==='server-only')return {};assert.ok(name in deps,name);return deps[name];}});
 return exports;
}
const input=(op:string)=>({recordId:'own-record',confirmed:true,...(op==='entry'?{paymentId:'provider-payment'}:{})});

test('payment review boundary rejects tenant overrides and arbitrary cache or provider data',()=>{
 for(const [op,schema] of Object.entries(contract.paymentReviewInputs)) {
  assert.equal(schema.safeParse(input(op)).success,true);
  for(const extra of [{arenaId:'foreign'},{actorId:'forged'},{status:'REFUNDED'}])assert.equal(schema.safeParse({...input(op),...extra}).success,false);
 }
 for(const path of ['/private','https://foreign.test','/torneios/../private'])assert.equal(contract.paymentReviewOutcomeSchema.safeParse({result:{ok:true},paths:[path]}).success,false);
 assert.equal(contract.paymentReviewOutcomeSchema.safeParse({result:{ok:true,payment:{token:'private'}},paths:[]}).success,false);
});

test('payment review HTTP checks origin and distinct permissions before invoking financial actions',async()=>{
 let auth:any={arenaRole:'STAFF',systemRole:'VIEWER',editPermissions:[]},calls=0,broken=false;
 class TooLarge extends Error{}
 const route=load('src/app/api/management/payment-reviews/[operation]/route.ts',{
  'next/server':{NextResponse:{json:(body:any,options:any)=>({body,status:200,...options})}},
  '@/lib/backend/services/management-session':{requireArenaAccess:async()=>auth},
  '@/lib/permissions':permissions,'@/lib/backend/origin-policy':{allowedFrontendOrigin},
  '@/lib/http/json-body':{readBoundedJson:async(r:any)=>{if(r.body==='large')throw new TooLarge();return r.body;},RequestBodyTooLargeError:TooLarge},
  '@/lib/backend/contracts/payment-review-actions':contract,
  '@/lib/backend/services/payment-review-mutations':{executePaymentReviewMutation:async()=>{calls++;if(broken)throw Error('private database credential');return{result:{ok:true},paths:[]};}},
 },{process:{env:{VX4_FRONTEND_ORIGINS:'["https://frontend.test"]'}}});
 const post=(op:string,body:any=input(op),origin='https://frontend.test')=>route.POST({body,headers:new Headers({origin})},{params:Promise.resolve({operation:op})});
 for(const permission of ['','finance:receivable:create','finance:receivable:settle','tournaments:manage']) {
  auth.editPermissions=permission?[permission]:[];
  for(const op of ['checkout','entry','registration'])assert.equal((await post(op)).status,permission===(op==='registration'?'tournaments:manage':'finance:receivable:settle')?200:403);
 }
 auth.editPermissions=['finance:receivable:settle'];const before=calls;
 assert.equal((await post('checkout',input('checkout'),'https://foreign.test')).status,403);
 assert.equal((await post('checkout',{...input('checkout'),arenaId:'foreign'})).status,400);
 assert.equal((await post('checkout','large')).status,413);
 assert.equal((await post('unknown')).status,404);assert.equal(calls,before);
 broken=true;const failure=await post('checkout');assert.equal(failure.status,500);assert.doesNotMatch(JSON.stringify(failure),/private database/);assert.equal(failure.headers['Cache-Control'],'private, no-store');
});

test('review dispatch projects minimal results and preserves cache effects and expected refusals',async()=>{
 const seen:any[]= [];let error:string|undefined;
 const action=(name:string)=>async(...args:any[])=>{seen.push([name,...args.slice(0,-1)]);args.at(-1).revalidatePath('/relatorios/pagamentos-online');return{ok:!error,error,providerToken:'private'};};
 const service=load('src/lib/backend/services/payment-review-mutations.ts',{
  './online-payment-review-actions':{releaseReviewedCheckoutAction:action('checkout'),releaseReviewedFinancialEntryAction:action('entry'),cancelReviewedRegistrationAction:action('registration')},
  '../contracts/payment-review-actions':contract,
 });
 for(const op of ['checkout','entry','registration']) {
  const result=await service.executePaymentReviewMutation(op,input(op));assert.equal(result.result.ok,true);assert.equal(seen.at(-1)[0],op);assert.deepEqual(result.paths,['/relatorios/pagamentos-online']);assert.doesNotMatch(JSON.stringify(result),/private|providerToken/);
 }
 assert.deepEqual(seen[1],['entry','own-record','provider-payment',true]);
 error='Este pagamento já foi alterado. Atualize a página.';assert.equal((await service.executePaymentReviewMutation('checkout',input('checkout'))).result.error,error);
 error='private SQL password';assert.doesNotMatch((await service.executePaymentReviewMutation('checkout',input('checkout'))).result.error,/private SQL/);
});

test('review transport forwards session and origin, fails closed and never retries ambiguous writes',async()=>{
 let calls=0,broken=false;const paths:string[]=[],env:any={VX4_BACKEND_ORIGIN:'https://backend.test'};
 const client=load('src/lib/finance/payment-review-mutation.ts',{
  'next/headers':{headers:async()=>new Headers({origin:'https://frontend.test'})},'next/cache':{revalidatePath:(path:string)=>paths.push(path)},
  '@/lib/backend/management-context-client':{managementCookieHeader:async()=>'padel_session=synthetic'},'@/lib/backend/http-client':{backendOrigin:(origin:string)=>origin},'@/lib/backend/contracts/payment-review-actions':contract,
 },{process:{env},URL,AbortSignal,fetch:async(url:URL,options:any)=>{calls++;assert.equal(url.pathname,'/api/management/payment-reviews/entry');assert.equal(options.headers.cookie,'padel_session=synthetic');assert.equal(options.headers.origin,'https://frontend.test');assert.deepEqual(JSON.parse(options.body),input('entry'));if(broken)throw Error('private timeout');return{ok:true,json:async()=>({result:{ok:true},paths:['/relatorios/pagamentos-online']})};}});
 assert.equal((await client.runPaymentReviewMutation('entry',input('entry'))).ok,true);assert.deepEqual(paths,['/relatorios/pagamentos-online']);
 broken=true;assert.equal((await client.runPaymentReviewMutation('entry',input('entry'))).ok,false);assert.equal(calls,2);
 delete env.VX4_BACKEND_ORIGIN;assert.equal((await client.runPaymentReviewMutation('entry',input('entry'))).ok,false);assert.equal(calls,2);assert.equal(paths.length,1);
 assert.doesNotMatch(readFileSync('src/lib/actions/online-payment-review.ts','utf8'),/backend\/services|lib\/prisma|lib\/payments/);
});
