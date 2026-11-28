import {cpSync,existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync,realpathSync,lstatSync,chmodSync} from 'node:fs';
import {resolve,join,relative,dirname,basename,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readBackendBuild} from './backend-build.mjs';
import {readFrontendBuild} from './frontend-artifact.mjs';
import {inspectFrontendStandalone} from './frontend-standalone.mjs';

function checkFiles(root){
 for(const file of readdirSync(root,{recursive:true})){
  const path=join(root,file),stat=lstatSync(path);
  if(!realpathSync(path).startsWith(realpathSync(root)+sep) || /^\.env(?:\.|$)/.test(basename(file)) || (!stat.isFile()&&!stat.isDirectory()&&!stat.isSymbolicLink()))throw Error('Unsafe service artifact file.');
 }
}
/** Copy only the completed role artifact and its explicit startup modules into the final image. */
export function prepareServiceImage(source,role,destination){
 if(!['frontend','backend'].includes(role))throw Error('Invalid service image role.');
 const root=realpathSync(source),output=resolve(destination);
 if(output===root || output.startsWith(root+sep))throw Error('Service image output must be outside the source checkout.');
 if(existsSync(output)&&readdirSync(output).length)throw Error('Service image output must be empty.');
 const target=role==='frontend'?readFrontendBuild(root):readBackendBuild(root);
 if(!realpathSync(target).startsWith(root+sep))throw Error('Service build escaped the source root.');
 const project=relative(root,target).split(sep).join('/');
 if(!new RegExp('^\\.service-build/'+role+'-[A-Za-z0-9]+$').test(project))throw Error('Invalid role artifact directory.');
 const artifact=join(target,'.next/standalone');checkFiles(artifact);
 if(role==='frontend'&&inspectFrontendStandalone(artifact).violations.length)throw Error('Private dependency in frontend image.');
 mkdirSync(join(output,project,'.next'),{recursive:true});
 cpSync(artifact,join(output,project,'.next/standalone'),{recursive:true});
 mkdirSync(join(output,'scripts/lib'),{recursive:true});
 const scripts=dirname(dirname(fileURLToPath(import.meta.url)));
 const modules=role==='frontend'?['runtime-frontend.mjs','lib/frontend-artifact.mjs','lib/frontend-environment.mjs']:['runtime-backend.mjs','runtime-server.mjs','lib/backend-build.mjs','lib/auth-database.mjs'];
 for(const file of modules)cpSync(join(scripts,file),join(output,'scripts',file));
 writeFileSync(join(output,'.service-build',role+'.json'),JSON.stringify({version:1,directory:project}));
 writeFileSync(join(output,'package.json'),JSON.stringify({name:'vx4-'+role,private:true,version:'0.1.0',engines:{node:'22.x'},scripts:{start:'node scripts/runtime-'+role+'.mjs'}},null,2));
 checkFiles(output);
 // Build contexts may originate in a private checkout. Runtime code must be readable by the restricted UID.
 chmodSync(output,0o755);
 for(const file of readdirSync(output,{recursive:true})){
  const path=join(output,file),stat=lstatSync(path);
  if(!stat.isSymbolicLink())chmodSync(path,stat.isDirectory()||(stat.mode&0o111)?0o755:0o644);
 }
 if(role==='frontend'&&inspectFrontendStandalone(output).violations.length)throw Error('Private dependency in final frontend image.');
 return {role,directory:output,project,entry:'scripts/runtime-'+role+'.mjs',files:readdirSync(output,{recursive:true}).length};
}
