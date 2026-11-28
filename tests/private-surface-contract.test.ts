import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as ranking from '../src/lib/backend/contracts/ranking-directory';
import * as radar from '../src/lib/backend/contracts/event-radar';
import * as capabilities from '../src/lib/backend/contracts/access-capabilities';
import * as permissions from '../src/lib/permissions';
import {withBackendOrigin} from './helpers/backend-origin';

function load(file:string,deps:Record<string,unknown>,globals:Record<string,unknown>={}) {
 const exports:any={};vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,withBackendOrigin({exports,Error,...globals,require:(name:string)=>{if(name==='server-only')return {};assert.ok(name in deps,name);return deps[name];}}));return exports;
}
const next={NextResponse:{json:(body:any,options:any)=>({body,status:200,...options})}};
test('ranking directory requires view permission, rejects authority queries and sanitizes infrastructure failures',async()=>{
 let auth:any={arenaRole:'STAFF',systemRole:'VIEWER',viewPermissions:[]},calls=0,broken=false;
 const route=load('src/app/api/management/tournaments/ranking-directory/route.ts',{
  'next/server':next,'@/lib/backend/services/management-session':{requireArenaAccess:async()=>auth},'@/lib/permissions':permissions,
  '@/lib/backend/services/ranking-directory':{resolveRankingDirectory:async()=>{calls++;if(broken)throw Error('private SQL credential');return[];}},
 });
 const get=(query='')=>route.GET({nextUrl:new URL('https://backend.test/api/management/tournaments/ranking-directory?'+query)});
 assert.equal((await get()).status,403);assert.equal(calls,0);auth.viewPermissions=['tournaments'];assert.equal((await get()).status,200);
 assert.equal((await get('arenaId=forged')).status,400);assert.equal((await get('view=all&view=private')).status,400);assert.equal(calls,1);
 broken=true;const result=await get();assert.equal(result.status,503);assert.doesNotMatch(JSON.stringify(result),/private SQL/);assert.equal(result.headers['Cache-Control'],'private, no-store');
});
test('ranking directory selects only displayed fields and scopes tournament counts to the session arena',async()=>{
 let seen:any;
 const service=load('src/lib/backend/services/ranking-directory.ts',{
  '@/lib/auth/guards':{requireModuleView:async(module:string)=>{assert.equal(module,'tournaments');return{arenaId:'own'};}},
  '@/lib/arena-database':{arenaDatabase:(id:string)=>{assert.equal(id,'own');return{rankingProfile:{findMany:async(query:any)=>{seen=query;return[];}}};}},'../contracts/ranking-directory':ranking,
 });
 assert.deepEqual(await service.resolveRankingDirectory(),[]);assert.equal(seen.where.arenaId,'own');assert.equal(seen.select._count.select.tournaments.where.arenaId,'own');assert.equal(seen.select.description,undefined);assert.equal(seen.select.rules,undefined);assert.equal(seen.select.cycles,undefined);
});
test('public radar and email capability endpoints accept no authority and never expose provider errors',async()=>{
 let broken=false,configured:any=true;
 const eventRoute=load('src/app/api/public/event-radar/route.ts',{'next/server':next,'@/lib/backend/services/event-radar':{resolveEventRadar:async()=>{if(broken)throw Error('private SQL');return[];}}});
 const emailRoute=load('src/app/api/public/access-capabilities/route.ts',{'next/server':next,'@/lib/auth/account-email':{accountEmailIsConfigured:()=>configured},'@/lib/backend/contracts/access-capabilities':capabilities});
 const request=(query='')=>({nextUrl:new URL('https://backend.test/api/public/query?'+query)});
 for(const route of [eventRoute,emailRoute])assert.equal((await route.GET(request('arenaId=forged'))).status,400);
 assert.deepEqual((await emailRoute.GET(request())).body,{emailRecovery:true});configured=false;assert.deepEqual((await emailRoute.GET(request())).body,{emailRecovery:false});configured={token:'private'};assert.equal((await emailRoute.GET(request())).status,503);
 broken=true;assert.doesNotMatch(JSON.stringify(await eventRoute.GET(request())),/private SQL/);
 assert.equal(capabilities.accessCapabilitiesSchema.safeParse({emailRecovery:true,apiKey:'private'}).success,false);
 assert.equal(radar.eventRadarSchema.safeParse([{id:'own',name:'Published',description:'',publicSlug:'public',registrationPhase:'LIVE',creationMode:'PUBLIC',arena:{name:'Arena',logoUrl:'',city:'',state:'',email:'private'},categories:[]}]).success,false);
});
test('public media gateway streams bytes and safe headers without forwarding credentials, and blocks traversal before fetch',async()=>{
 const calls:any[]=[];let failed=false;
 const route=load('src/app/media/uploads/[...filePath]/route.ts',{}, {process:{env:{VX4_BACKEND_ORIGIN:'https://backend.test'}},URL,Headers,Response,AbortSignal,fetch:async(url:URL,options:any)=>{calls.push({url,options});if(failed)throw Error('private filesystem path');return new Response('synthetic-svg',{headers:{'content-type':'image/svg+xml','content-security-policy':'sandbox','cache-control':'public, max-age=31536000, immutable','set-cookie':'private-cookie','x-private':'secret'}});}});
 const get=(filePath:string[])=>route.GET(new Request('https://frontend.test/media/uploads/file',{headers:{cookie:'private-session',authorization:'private-token'}}),{params:Promise.resolve({filePath})});
 const response=await get(['arenas','own','logo.svg']);assert.equal(await response.text(),'synthetic-svg');assert.equal(response.headers.get('content-security-policy'),'sandbox');assert.equal(response.headers.get('set-cookie'),null);assert.equal(response.headers.get('x-private'),null);assert.equal(calls[0].url.pathname,'/api/media/uploads/arenas/own/logo.svg');assert.equal(calls[0].options.headers.cookie,undefined);assert.equal(calls[0].options.redirect,'error');
 for(const filePath of [[],['..','private'],['.'],['folder/file'],['folder\\file'],['nul\0file']])assert.equal((await get(filePath)).status,404);
 assert.equal(calls.length,1);failed=true;const failure=await get(['logo.png']);assert.equal(failure.status,503);assert.doesNotMatch(await failure.text(),/private filesystem/);assert.equal(calls.length,2);
});
test('only backend registration can start database workers, preserving runtime and build gates',async()=>{
 const frontend=load('src/instrumentation.ts',{});await frontend.register();
 for(const runtime of ['nodejs','edge'])for(const phase of [undefined,'phase-production-build']) {
  const calls:string[]=[];const backend=load('src/lib/backend/instrumentation.ts',{
   '@/lib/academy/plan-price-worker':{startPlanPriceWorker:()=>calls.push('prices')},'@/lib/academy/lesson-credit-worker':{startLessonCreditWorker:()=>calls.push('credits')},'@/lib/payments/portal-checkout-expiry-worker':{startPortalCheckoutExpiryWorker:()=>calls.push('expiry')},
  },{process:{env:{NEXT_RUNTIME:runtime,NEXT_PHASE:phase,PORTAL_CHECKOUT_EXPIRY_WORKER_ENABLED:'true'}}});
  await backend.register();assert.deepEqual(calls,runtime==='nodejs'&&!phase?['prices','credits','expiry']:[]);
 }
});
