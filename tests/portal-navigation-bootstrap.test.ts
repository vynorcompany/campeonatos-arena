import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";

function deferred<T>() { let resolve!: (value:T)=>void; const promise=new Promise<T>(done=>{resolve=done;}); return {promise,resolve}; }
function load(overrides:Record<string,unknown>={}) {
  const calls: {name:string;args:unknown[]}[]=[];
  const exports:Record<string,any>={};
  const fixtures:Record<string,unknown>={
    resolvePortalSection:(section:string)=>section, arenaBookingPath:(slug:string)=>`/${slug}/reserva`,
    redirect:(url:string)=>{throw Error(`REDIRECT:${url}`);}, notFound:()=>{throw Error("NOT_FOUND");},
    getPublicPlayerContext:async()=>({currentClient:{playerId:"own-player",name:"Own athlete"},athleteIdentity:{arenas:[]}}),
    getPublicArenaShell:async()=>({slug:"arena"}),getPortalAlias:async()=>null,
    PublicClientAuthForm:()=>null, PublicStandings:()=>null,
    ...overrides,
  };
  vm.runInNewContext(ts.transpileModule(readFileSync("src/app/classificacao/[arenaSlug]/page.tsx","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{
    exports,require:(name:string)=>name==="react/jsx-runtime"?jsx:new Proxy({}, {get:(_,key)=>(...args:unknown[])=>{calls.push({name:String(key),args});const fn=fixtures[String(key)] as ((...args:unknown[])=>unknown)|undefined;return fn?fn(...args):null;}}),
  });
  return {calls,render:(section="home",slug="arena")=>exports.default({params:Promise.resolve({arenaSlug:slug}),searchParams:Promise.resolve({section})})};
}

test("Portal starts session and shell while the alias lookup is pending",async()=>{
  const alias=deferred<string|null>(); const page=load({getPortalAlias:()=>alias.promise});
  const rendered=page.render(); await new Promise(done=>setImmediate(done));
  assert.ok(page.calls.some(call=>call.name==="getPublicPlayerContext"));
  assert.ok(page.calls.some(call=>call.name==="getPublicArenaShell"));
  alias.resolve(null); await rendered;
});

test("canonical aliases redirect even if speculative reads fail",async()=>{
  const alias=deferred<string|null>();const page=load({getPortalAlias:()=>alias.promise,getPublicArenaShell:()=>Promise.reject(Error("unavailable old slug"))});
  const result=page.render("home","old-slug");await new Promise(done=>setImmediate(done));alias.resolve("new-slug");
  await assert.rejects(result,/REDIRECT:\/classificacao\/new-slug/);
});

test("finance omits the product catalog; the ordering menu still loads it",async()=>{
  for(const section of ["finance","comandas"]){const page=load();await page.render(section);const call=page.calls.find(call=>call.name==="getPublicClientComandas");assert.deepEqual(JSON.parse(JSON.stringify(call?.args)),["arena","own-player",{catalog:section==="comandas"}]);}
});

test("anonymous Portal does not request private section data",async()=>{
  const page=load({getPublicPlayerContext:async()=>({currentClient:null,athleteIdentity:null})});await page.render("finance");
  assert.equal(page.calls.some(call=>["getPublicClientFinance","getPublicClientComandas","getAthletePortalNotifications"].includes(call.name)),false);
});

test("only the teacher screen requests the smaller teaching projection",async()=>{
 for(const section of ["teacher","lessons","classes","leagues"]){const page=load({getArenaPublicStandings:async()=>({arena:{slug:"arena"}})});await page.render(section);const call=page.calls.find(call=>call.name==="getPublicLeaguePortal");assert.equal(call?.args[3],section==="teacher"?"teacher":undefined);}
});
