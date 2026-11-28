import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import {readBackendBuild} from './lib/backend-build.mjs';
import {readFrontendBuild} from './lib/frontend-artifact.mjs';
import {ciRuntimeEnvironments} from './lib/ci-runtime-environment.mjs';

const environments=ciRuntimeEnvironments(process.env);
// Refuse to reuse an unrelated runtime already occupying either test port.
for(const port of [Number(environments.frontend.PORT),3013]) {
 const probe=createServer();
 await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(port,'127.0.0.1',resolve);});
 await new Promise((resolve,reject)=>probe.close(error=>error?reject(error):resolve()));
}
const children=[];
let stopping=false;
function stop(signal='SIGTERM') {stopping=true;for(const child of children)if(child.exitCode===null && child.signalCode===null)child.kill(signal);}
function start(entry,env) {
 const child=spawn(process.execPath,[entry],{env,stdio:'inherit'});children.push(child);
 child.on('error',()=>{process.exitCode=1;stop();});
 child.on('exit',()=>{if(!stopping){process.exitCode=1;stop();}});
 return child;
}
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>stop(signal));
try {
 const backend=start(join(readBackendBuild(resolve('.')),'.next/standalone/server.js'),environments.backend);
 let ready=false;
 for(let attempt=0;attempt<100 && !stopping;attempt++) {
  if(backend.exitCode!==null || backend.signalCode!==null)break;
  try {const response=await fetch('http://127.0.0.1:3013/api/health',{signal:AbortSignal.timeout(1000)});if(response.ok){ready=true;break;}}catch{}
  await new Promise(resolve=>setTimeout(resolve,200));
 }
 if(!ready)throw new Error('Independent CI backend did not become ready.');
 start(join(readFrontendBuild(resolve('.')),'.next/standalone/runtime/frontend-native-entry.mjs'),environments.frontend);
} catch(error) {console.error(error);process.exitCode=1;stop();}
