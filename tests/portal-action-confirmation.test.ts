import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync}from"node:fs";import{createRequire}from"node:module";import vm from"node:vm";import ts from"typescript";
const require=createRequire(import.meta.url);
function formHarness(confirm:((value:any)=>void)|null,action:(f:FormData)=>Promise<unknown>){
 const exports:any={},errors:any[]=[],successes:any[]=[],tasks:Promise<unknown>[]=[],refreshes:any[]=[];let index=0;
 const react={useCallback:(f:any)=>f,useId:()=>"qa",useRef:()=>({current:null}),useState:()=>{const i=index++;return[i===2?false:"",(value:any)=>(i===0?errors:i===1?successes:[]).push(value)]},useTransition:()=>[false,(fn:any)=>tasks.push(fn())]};
 const mocks:any={react,"next/navigation":{useRouter:()=>({refresh:()=>refreshes.push(true),push:()=>{}})},"@/components/portal/action-confirmation":{usePortalConfirmation:()=>confirm},"@/components/ui/modal":{Modal:()=>null},"./safe-action-form.utilities":{viewStyles:{}}};
 vm.runInNewContext(ts.transpileModule(readFileSync("src/components/forms/safe-action-form.tsx","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{exports,FormData:class{},require:(key:string)=>mocks[key]??require(key)});
 const element=exports.SafeActionForm({action,children:null,successMessage:"Solicitação enviada à arena."});
 return{async submit(){element.props.onSubmit({preventDefault(){},stopPropagation(){},currentTarget:{}});await Promise.all(tasks)},errors,successes,refreshes};
}
test("formulários do portal confirmam somente o sucesso; erros não abrem modal",async()=>{
 const notices:any[]=[];const ok=formHarness(value=>notices.push(value),async()=>({}));await ok.submit();assert.equal(notices.length,1);assert.equal(notices[0].message,"Solicitação enviada à arena.");assert.equal(ok.refreshes.length,1);
 for(const action of [async()=>({error:"Sem vagas"}),async()=>{throw Error("Sem vagas")}]){const bad=formHarness(value=>notices.push(value),action);await bad.submit();assert.equal(notices.length,1);assert.equal(bad.refreshes.length,0);}
});
test("formulários administrativos preservam o retorno discreto existente",async()=>{const ok=formHarness(null,async()=>({}));await ok.submit();assert.ok(ok.successes.includes("Solicitação enviada à arena."));});
