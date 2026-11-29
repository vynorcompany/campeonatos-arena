import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { portalMenu, resolvePortalSection, type PortalVisibility } from "../src/lib/portal/menu";
const require=createRequire(import.meta.url);
const enabled:PortalVisibility={athletePortalShowBooking:true,athletePortalShowReservations:true,athletePortalShowClasses:true,athletePortalShowLessons:true,athletePortalShowLeagues:true,athletePortalShowDoublesRadar:true};
test("cada menu desativado desaparece e sua URL não reabre o painel",()=>{
 const mapping={athletePortalShowBooking:["schedule","booking"],athletePortalShowReservations:["reservations"],athletePortalShowClasses:["classes"],athletePortalShowLessons:["lessons"],athletePortalShowLeagues:["leagues"],athletePortalShowDoublesRadar:["radar"]} as const;
 for(const [key,sections]of Object.entries(mapping)){
  const settings={...enabled,[key]:false};
  for(const section of sections){assert.ok(!portalMenu(settings,false).some(item=>item.section===section));assert.equal(resolvePortalSection(section,settings),"profile");}
 }
 assert.equal(resolvePortalSection("schedule",enabled),"booking");
 assert.equal(resolvePortalSection("profile",Object.fromEntries(Object.keys(enabled).map(key=>[key,false])) as PortalVisibility),"profile");
});
test("atalho móvel respeita reservas ocultas mesmo com agendamento online habilitado",()=>{
 const exports:any={};
 const mocks:any={"next/link":{__esModule:true,default:({children,...props}:any)=>React.createElement("a",props,children)},"@/components/athlete-portal-wordmark":{AthletePortalWordmark:()=>null}};
 vm.runInNewContext(ts.transpileModule(readFileSync("src/components/portal/portal-navigation.tsx","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{exports,require:(key:string)=>mocks[key]??require(key)});
 const render=(settings:PortalVisibility)=>renderToStaticMarkup(React.createElement(exports.PortalBottomNav,{items:portalMenu(settings,false),current:"home",bookingAvailable:true,href:(s:string)=>`/test/${s}`}));
 assert.doesNotMatch(render({...enabled,athletePortalShowBooking:false,athletePortalShowReservations:false}),/href="\/test\/(schedule|booking|reservations)"/);
 assert.match(render({...enabled,athletePortalShowReservations:false}),/href="\/test\/schedule"/);
 assert.match(render({...enabled,athletePortalShowBooking:false}),/href="\/test\/reservations"/);
});
