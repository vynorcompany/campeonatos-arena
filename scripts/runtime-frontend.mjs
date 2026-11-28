import {spawn} from 'node:child_process';
import {mkdirSync,chownSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {frontendEnvironment} from './lib/frontend-environment.mjs';
import {readFrontendBuild} from './lib/frontend-artifact.mjs';

const target=readFrontendBuild(resolve('.')),artifact=join(target,'.next/standalone');
const environment=frontendEnvironment(process.env);
for(const key of ['VX4_FRONTEND_AUDIT_KEY_ID','VX4_FRONTEND_AUDIT_PRIVATE_KEY']){
 if(!process.env[key])throw Error('A identidade de auditoria do frontend é obrigatória.');
 environment[key]=process.env[key];
}
const root=process.getuid?.()===0;
if(root){
 const project=JSON.parse(readFileSync(join(artifact,'frontend-runtime.json'),'utf8')).entry;
 for(const relative of ['.next/cache','.next/server/route-cache']){
  const path=join(artifact,project,'..',relative);mkdirSync(path,{recursive:true});chownSync(path,65534,65534);
 }
 process.setgroups([]);
}
const server=spawn(process.execPath,[join(artifact,'runtime/frontend-native-entry.mjs')],{cwd:artifact,env:environment,stdio:'inherit',...(root?{uid:65534,gid:65534}:{})});
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.kill(signal));
server.on('error',()=>{console.error('Não foi possível iniciar o frontend independente.');process.exitCode=1;});
server.on('exit',code=>{process.exitCode=code??1;});
