import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { portalLeagueQuerySchema, portalLeagueSchema } from "../src/lib/backend/contracts/portal-league";

function loader({ linked = true, teacher = true } = {}) {
 const calls: { name: string; args: any }[] = [];
 const management = { planAssignments: [{plan:{id:"plan",name:"Plano",classesPerMonth:8,monthlyPriceCents:25000}}], studentAssignments: [{student:{id:"student",name:"Aluno",remainingClasses:3,subscriptions:[{classesPerMonth:8,plan:{name:"Plano"}}],monthlyBalances:[],classGroupEnrollments:[],attendances:[{id:"absence",status:"ABSENT"}]}}], scheduleOccurrences:[{id:"lesson",title:"Aula",startsAt:new Date("2040-01-01T12:00:00Z"),status:"SCHEDULED"}], classGroups:[] };
 const db = new Proxy({}, {get: (_target, table: string) => new Proxy({}, {get: (_model, method: string) => async (args: any) => { calls.push({name:`${table}.${method}`,args}); return table==="teacher"&&method==="findFirst" ? teacher ? management : null : method==="findFirst" ? null : []; }})});
 const exports: Record<string, any> = {};
 const fixtures: Record<string, any> = {
  prisma:{arena:{findUnique:async()=>({id:"own-arena",courts:[]})}},
  arenaDatabase:(arena:string)=>{assert.equal(arena,"own-arena");return db;},
  getPublicLinkedPlayerIds:async(arena:string,player:string)=>{assert.equal(arena,"own-arena");assert.equal(player,"own-player");return linked?[player]:[];},
  withArenaTransaction:async(arena:string,fn:Function)=>{assert.equal(arena,"own-arena");return fn(db);},
  instantToArenaWallClock:(date:Date)=>date,arenaWallClockToInstant:(date:Date)=>date,
  portalEventCompetitionWhere:()=>({}), activeCourtOccurrenceWhere:()=>({}),
  playerLessonCredits:async()=>{calls.push({name:"playerLessonCredits",args:null});return null;},
  lessonCreditBalances:async(_tx:any,arena:string,students:string[])=>{assert.equal(arena,"own-arena");return new Map(students.map(id=>[id,3]));},
 };
 vm.runInNewContext(ts.transpileModule(readFileSync("src/lib/backend/services/public-league-portal.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:()=>fixtures,Date,Intl,Map,Set});
 return {calls,read:(scope?:"teacher")=>exports.getPublicLeaguePortal("arena","own-player",undefined,scope)};
}
test("teacher projection preserves plans, students, makeups, agenda and credits without querying athlete/event data",async()=>{
 const full=loader(), scoped=loader();const original=await full.read(),teacher=await scoped.read("teacher");
 assert.deepEqual(JSON.parse(JSON.stringify(teacher.teacherManagement)),JSON.parse(JSON.stringify(original.teacherManagement)));
 assert.ok(portalLeagueSchema.safeParse(teacher).success);
 assert.deepEqual(scoped.calls.map(c=>c.name),["teacher.findFirst","scheduleOccurrence.findMany"]);
 assert.ok(full.calls.length>scoped.calls.length+10);
 assert.deepEqual(JSON.parse(JSON.stringify(scoped.calls[0].args.where)),{arenaId:"own-arena",playerId:"own-player",active:true});
 assert.equal(teacher.teacherManagement.students[0].remainingClasses,3);
 assert.deepEqual([...teacher.teacherManagement.students[0].pendingMakeups],["absence"]);
});
test("teacher projection requires a linked account and an active teacher in the authenticated arena",async()=>{
 const unlinked=loader({linked:false});assert.equal(await unlinked.read("teacher"),null);assert.equal(unlinked.calls.length,0);
 const nonTeacher=loader({teacher:false});assert.equal(await nonTeacher.read("teacher"),null);assert.deepEqual(nonTeacher.calls.map(c=>c.name),["teacher.findFirst"]);
});
test("teacher projection query accepts only the fixed scope and never accepts a supplied identity",()=>{
 assert.ok(portalLeagueQuerySchema.safeParse({arenaSlug:"arena",scope:"teacher"}).success);
 for(const value of [{scope:"admin"},{scope:"teacher",teacherId:"other"},{scope:"teacher",playerId:"other"}])assert.equal(portalLeagueQuerySchema.safeParse({arenaSlug:"arena",...value}).success,false);
});
