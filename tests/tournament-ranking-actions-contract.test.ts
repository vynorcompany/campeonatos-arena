import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as contracts from "../src/lib/backend/contracts/tournament-ranking-actions";
import * as permissions from "../src/lib/permissions";
import {allowedFrontendOrigin} from "../src/lib/backend/origin-policy";
function load(path:string,deps:Record<string,unknown>,extra:Record<string,unknown>={}){const exports:any={};vm.runInNewContext(ts.transpileModule(readFileSync(path,"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,{exports,FormData,Error,...extra,require:(name:string)=>{if(name==="server-only")return{};assert.ok(name in deps,name);return deps[name];}});return exports;}
test("ranking contracts reject caller authority, duplicated scalars and untrusted cache effects",()=>{
 const f=new FormData();f.set('rankingId','own');f.set('arenaId','forged');assert.deepEqual(contracts.rankingMutationPayload('reset',f),{rankingId:'own'});f.append('rankingId','other');assert.throws(()=>contracts.rankingMutationPayload('reset',f));
 const file=new FormData();file.set('name',new Blob(['private']),'file');assert.throws(()=>contracts.rankingMutationPayload('create',file));
 for(const operation of Object.keys(contracts.rankingMutationFields) as contracts.RankingMutationOperation[])for(const input of [{arenaId:'forged'},{userId:'forged'},{name:['a','b']},{rankingId:'x'.repeat(4001)}])assert.equal(contracts.rankingMutationInputSchema(operation).safeParse(input).success,false);
 for(const paths of [['https://foreign.test'],['//foreign.test'],['/torneios/rankings/../../private'],['/torneios/own']])assert.equal(contracts.rankingMutationOutcomeSchema.safeParse({rankingId:null,state:null,refresh:false,paths}).success,false);
 assert.equal(contracts.rankingMutationOutcomeSchema.safeParse({rankingId:'own',state:null,refresh:true,paths:['/torneios/rankings/own'],providerPayload:'private'}).success,false);
});
test("ranking HTTP requires explicit ranking permission and trusted Origin before every write",async()=>{
 let auth:any={arenaRole:'STAFF',systemRole:'VIEWER',viewPermissions:['tournaments'],editPermissions:[]},calls=0,broken=false;
 const route=load('src/app/api/management/tournaments/ranking-actions/[operation]/route.ts',{'next/server':{NextResponse:{json:(body:any,options:any)=>({status:200,body,...options})}},'@/lib/backend/services/management-session':{requireArenaAccess:async()=>auth},'@/lib/permissions':permissions,'@/lib/backend/origin-policy':{allowedFrontendOrigin},'@/lib/http/json-body':{readBoundedJson:async(r:any)=>r.body,RequestBodyTooLargeError:class extends Error{}},'@/lib/backend/contracts/tournament-ranking-actions':contracts,'@/lib/backend/services/tournament-ranking-mutations':{executeRankingMutation:async()=>{calls++;if(broken)throw Error('private database password');return{rankingId:null,state:null,refresh:true,paths:[]};}}},{process:{env:{VX4_FRONTEND_ORIGINS:'["https://frontend.test"]'}}});
 const post=(operation:string,body:any={},origin='https://frontend.test')=>route.POST({headers:new Headers({origin}),body},{params:Promise.resolve({operation})});
 for(const edit of [[],['tournaments:manage'],['tournaments:results'],['matches']]){auth.editPermissions=edit;for(const op of Object.keys(contracts.rankingMutationFields))assert.equal((await post(op)).status,403);}assert.equal(calls,0);
 auth.editPermissions=['tournaments:rankings'];for(const op of Object.keys(contracts.rankingMutationFields))assert.equal((await post(op)).status,200);assert.equal(calls,7);
 assert.equal((await post('reset',{},'https://foreign.test')).status,403);assert.equal((await post('reset',{arenaId:'forged'})).status,400);assert.equal((await post('unknown')).status,404);assert.equal(calls,7);
 broken=true;const failure=await post('reset');assert.equal(failure.status,500);assert.doesNotMatch(JSON.stringify(failure),/private database/);assert.equal(failure.headers['Cache-Control'],'private, no-store');
});
test("ranking dispatcher retains IDs, action-state signatures and cache effects without leaking failures",async()=>{
 let failure:Error|null=null,stateError:string|null=null;const calls:string[]=[];
 const names={create:'createRankingProfileAction',profile:'updateRankingProfileAction',points:'updateRankingPointsAction',configuration:'updateRankingConfigurationAction',reset:'resetRankingPointsAction',cycle:'createRankingCycleAction',delete:'deleteRankingProfileAction'};
 const actions:any={};for(const [op,name] of Object.entries(names))actions[name]=async(...args:any[])=>{const form=args.find(x=>x instanceof FormData),effects=args.at(-1);assert.ok(form);if(op==='configuration')assert.deepEqual(JSON.parse(JSON.stringify(args[0])),{error:null,success:null});calls.push(op);if(failure)throw failure;effects.refreshTournamentRoutes();effects.revalidatePath('/torneios/rankings/own');return op==='create'?'created':op==='configuration'?{error:stateError,success:stateError?null:'Configuração salva com sucesso.'}:undefined;};
 const service=load('src/lib/backend/services/tournament-ranking-mutations.ts',{'./tournament-rankings-actions':actions,'../contracts/tournament-ranking-actions':contracts});
 for(const op of Object.keys(names)){const result=await service.executeRankingMutation(op,{});assert.equal(result.refresh,true);assert.deepEqual(result.paths,['/torneios/rankings/own']);assert.equal(calls.at(-1),op);assert.equal(result.rankingId,op==='create'?'created':null);}
 failure=new Error('Ranking não encontrado.');assert.equal((await service.executeRankingMutation('reset',{})).state.error,failure.message);
 failure=new Error('private SQL');await assert.rejects(service.executeRankingMutation('reset',{}),/private SQL/);failure=null;stateError='private SQL';assert.doesNotMatch((await service.executeRankingMutation('configuration',{})).state.error,/private SQL/);
 assert.doesNotMatch(readFileSync('src/lib/actions/tournament/rankings.ts','utf8'),/prisma|backend\/services|lib\/services|lib\/auth/);
});
test("ranking transport fails closed without backend and never retries an uncertain mutation",async()=>{
 let calls=0,broken=false,refreshes=0;const paths:string[]=[],env:any={VX4_BACKEND_ORIGIN:'https://backend.test'};
 const client=load('src/lib/tournament/ranking-mutation.ts',{'next/headers':{headers:async()=>new Headers({origin:'https://frontend.test'})},'next/cache':{revalidatePath:(p:string)=>paths.push(p)},'./revalidation':{refreshTournamentRoutes:()=>refreshes++},'@/lib/backend/management-context-client':{managementCookieHeader:async()=>'padel_session=synthetic'},'@/lib/backend/http-client':{backendOrigin:(o:string)=>o},'@/lib/backend/contracts/tournament-ranking-actions':contracts},{process:{env},URL,AbortSignal,fetch:async(url:URL,options:any)=>{calls++;assert.equal(url.pathname,'/api/management/tournaments/ranking-actions/reset');assert.equal(options.headers.cookie,'padel_session=synthetic');assert.equal(options.headers.origin,'https://frontend.test');assert.deepEqual(JSON.parse(options.body),{rankingId:'own'});if(broken)throw Error('private timeout');return{ok:true,json:async()=>({rankingId:null,state:null,refresh:true,paths:['/torneios/rankings/own']})};}});
 const form=new FormData();form.set('rankingId','own');form.set('arenaId','forged');assert.equal((await client.runRankingMutation('reset',form)).state,null);assert.equal(refreshes,1);assert.deepEqual(paths,['/torneios/rankings/own']);broken=true;assert.match((await client.runRankingMutation('reset',form)).state.error,/Confira o ranking/);assert.equal(calls,2);assert.equal(refreshes,1);delete env.VX4_BACKEND_ORIGIN;assert.match((await client.runRankingMutation('reset',form)).state.error,/Confira o ranking/);assert.equal(calls,2);
 assert.doesNotMatch(readFileSync('src/lib/tournament/ranking-mutation.ts','utf8'),/backend\/services|prisma/);
});
