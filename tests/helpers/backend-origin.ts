import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {backendOrigin} from '../../src/lib/backend/http-client';

const source=ts.transpileModule(readFileSync(new URL('../../src/lib/backend/required-origin.ts',import.meta.url),'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText;

/** Load the real origin guard against the same mutable environment as the VM. */
export function withBackendOrigin<T extends object>(context:T):Omit<T,'require'> & {require:(name:string)=>unknown} {
 const globals=context as Record<string,unknown>,exports:Record<string,unknown>={};
 vm.runInNewContext(source,{
  exports,Error,process:globals.process??process,
  require:(name:string)=>{if(name==='server-only')return {};if(name==='./http-client')return {backendOrigin};throw Error(`Unexpected origin guard dependency: ${name}`);},
 });
 const original=globals.require;
 return {...context,require:(name:string)=>{
  if(name==='@/lib/backend/required-origin')return exports;
  if(typeof original!=='function')throw Error(`Unexpected dependency: ${name}`);
  return original(name);
 }};
}
