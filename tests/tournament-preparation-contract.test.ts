import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as contract from '../src/lib/backend/contracts/tournament-preparation';
import * as permissions from '../src/lib/permissions';

function load(path:string,deps:Record<string,unknown>,globals:Record<string,unknown>={}) {
 const exports:any={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,...globals,require:(name:string)=>{if(name==='server-only')return {};assert.ok(name in deps,name);return deps[name];}});return exports;
}
test('preparation contracts reject authority fields and private or excessive roster data',()=>{
 for(const view of ['pairs','groups'])for(const field of ['arenaId','userId','playerId'])assert.equal(contract.tournamentPreparationQuerySchema.safeParse({view,[field]:'forged'}).success,false);
 assert.equal(contract.tournamentPreparationQuerySchema.safeParse({view:'groups',tournamentId:''}).success,false);
 for(const schema of [contract.tournamentPairsWorkspaceSchema,contract.tournamentGroupsWorkspaceSchema]) {
  assert.equal(schema.safeParse({activeTournaments:[],activeTournament:null}).success,true);
  assert.equal(schema.safeParse({activeTournaments:[{id:'own',name:'own',arenaId:'private'}],activeTournament:null}).success,false);
 }
 const data={activeTournaments:[],activeTournament:{id:'own',publicRegistrationCount:1,entries:[{id:'entry',playerId:'athlete',seedPoints:10,player:{name:'Athlete',email:'private'}}],pairs:[]}};
 assert.equal(contract.tournamentPairsWorkspaceSchema.safeParse(data).success,false);
});
test('preparation reads require the matching view permission and reject duplicate or foreign query authority',async()=>{
 let auth:any={arenaRole:'STAFF',systemRole:'VIEWER',viewPermissions:[]},calls=0,broken=false;
 const resolve=async()=>{calls++;if(broken)throw Error('private SQL credential');return{activeTournaments:[],activeTournament:null};};
 const route=load('src/app/api/management/tournaments/preparation/route.ts',{
  'next/server':{NextResponse:{json:(body:any,options:any)=>({body,status:200,...options})}},'@/lib/backend/services/management-session':{requireArenaAccess:async()=>auth},'@/lib/permissions':permissions,'@/lib/backend/contracts/tournament-preparation':contract,'@/lib/backend/services/tournament-preparation':{resolveTournamentPairsWorkspace:resolve,resolveTournamentGroupsWorkspace:resolve},
 });
 const get=(query:string)=>route.GET({nextUrl:new URL(`https://backend.test/api/management/tournaments/preparation?${query}`)});
 for(const permission of ['','pairs','groups','tournaments']) {
  auth.viewPermissions=permission?[permission]:[];
  for(const view of ['pairs','groups'])assert.equal((await get(`view=${view}`)).status,permission===view?200:403,`${permission}:${view}`);
 }
 auth.viewPermissions=['pairs','groups'];const before=calls;
 for(const query of ['view=pairs&arenaId=forged','view=pairs&view=groups','view=groups&tournamentId=one&tournamentId=two','view=unknown'])assert.equal((await get(query)).status,400);
 assert.equal(calls,before);broken=true;const result=await get('view=pairs');assert.equal(result.status,503);assert.doesNotMatch(JSON.stringify(result),/private SQL/);assert.equal(result.headers['Cache-Control'],'private, no-store');
});
test('preparation clients forward only selection and cookies and never load local database fallbacks',async()=>{
 const env:any={VX4_BACKEND_ORIGIN:'https://backend.test'},calls:any[]=[];
 const client=load('src/lib/tournament/preparation-workspace.ts',{
  '@/lib/backend/http-client':{readBackendContract:async(...args:any[])=>{calls.push(args);return{activeTournament:null,activeTournaments:[]};}},'@/lib/backend/management-context-client':{managementCookieHeader:async()=>'padel_session=synthetic'},'@/lib/backend/contracts/tournament-preparation':contract,
 },{process:{env},URLSearchParams,Error});
 await client.getTournamentPairsWorkspace('own');await client.getTournamentGroupsWorkspace();
 assert.equal(calls[0][1],'/api/management/tournaments/preparation?view=pairs&tournamentId=own');assert.equal(calls[1][1],'/api/management/tournaments/preparation?view=groups');assert.deepEqual(JSON.parse(JSON.stringify(calls[0][3])),{cookie:'padel_session=synthetic'});
 delete env.VX4_BACKEND_ORIGIN;await assert.rejects(client.getTournamentPairsWorkspace('own'),/indisponível/);assert.equal(calls.length,2);
 for(const path of ['src/lib/tournament/preparation-workspace.ts','src/app/(app)/duplas/page.tsx','src/app/(app)/grupos/page.tsx'])assert.doesNotMatch(readFileSync(path,'utf8'),/getArenaDashboard|@\/lib\/services|@\/lib\/prisma|backend\/services/);
});
