import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,realpathSync,writeFileSync} from 'node:fs';
import {basename,join,relative,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const privatePackages=new Set(['@prisma/client','prisma','bcryptjs','@aws-sdk/client-s3','pdf-parse','pdfjs-dist','@napi-rs/canvas']);
const privatePath=/(?:^|\/)node_modules\/(?:@prisma(?:\/|$)|\.prisma(?:\/|$)|prisma(?:\/|$)|bcryptjs(?:\/|$)|@aws-sdk(?:\/|$)|pdf-parse(?:\/|$)|pdfjs-dist(?:\/|$)|@napi-rs\/canvas(?:\/|$))/;
export function inspectFrontendStandalone(directory) {
 const root=realpathSync(directory),files=readdirSync(root,{recursive:true}),violations=[];
 for(const file of files) {
  const name=file.split(sep).join('/'),path=join(root,file);
  if(!realpathSync(path).startsWith(root+sep))violations.push({kind:'external-link',file:name});
  if(privatePath.test(name) || /^\.env(?:\.|$)/.test(basename(file)) || basename(file)==='request-audit.cjs')violations.push({kind:'private-file',file:name});
  if(basename(file)==='package.json') {
   const pkg=JSON.parse(readFileSync(path,'utf8'));
   if(privatePackages.has(pkg.name))violations.push({kind:'private-package',file:name});
   if(file==='package.json')for(const dependency of Object.keys({...pkg.dependencies,...pkg.devDependencies}))if(privatePackages.has(dependency))violations.push({kind:'private-dependency',file:name,dependency});
  }
 }
 return {fileCount:files.length,violations};
}

/** Complete only the framework artifact; the service launcher/audit is packaged separately. */
export function prepareFrontendStandalone(root,target) {
 const project=relative(realpathSync(root),realpathSync(target)).split(sep).join('/');
 if(!/^\.service-build\/frontend-[A-Za-z0-9]+$/.test(project))throw Error('Invalid frontend build directory.');
 const standalone=join(target,'.next/standalone'),entry=join(standalone,project,'server.js');
 if(!existsSync(entry))throw Error('Native standalone entry missing.');
 const routes=Object.keys(JSON.parse(readFileSync(join(target,'.next/server/app-paths-manifest.json'),'utf8'))).filter(path=>path.startsWith('/api/'));
 const gateways=new Set(['/api/version/route','/api/[...path]/route','/api/agenda/availability/route','/api/agenda/version/route']);
 if(!routes.includes('/api/[...path]/route') || routes.some(path=>!gateways.has(path)))throw Error('Private API route in frontend build.');
 // Next traces the source repository manifest. It is build-time metadata;
 // replace it with the actual public runtime dependencies, without DB tools.
 const dependencies=Object.fromEntries(['next','react','react-dom'].map(name=>[name,JSON.parse(readFileSync(join(standalone,'node_modules',name,'package.json'),'utf8')).version]));
 writeFileSync(join(standalone,'package.json'),JSON.stringify({name:'vx4-frontend',private:true,version:'0.1.0',engines:{node:'22.x'},dependencies},null,2));
 const app=join(standalone,project),assets=join(root,'public');
 if(existsSync(assets))cpSync(assets,join(app,'public'),{recursive:true,filter:path=>path!==join(assets,'uploads')});
 if(existsSync(join(target,'.next/static'))){mkdirSync(join(app,'.next'),{recursive:true});cpSync(join(target,'.next/static'),join(app,'.next/static'),{recursive:true});}
 const runtime=join(standalone,'runtime');mkdirSync(runtime,{recursive:true});
 for(const name of ['frontend-native-entry.mjs','frontend-native-runtime.mjs','frontend-environment.mjs','frontend-audit-signature.cjs','frontend-request-audit.cjs','http-audit-context.cjs','native-http-wrapper.cjs'])cpSync(join(dirname(fileURLToPath(import.meta.url)),name),join(runtime,name));
 writeFileSync(join(standalone,'frontend-runtime.json'),JSON.stringify({version:1,entry:relative(standalone,entry).split(sep).join('/')}));
 const report=inspectFrontendStandalone(standalone);
 if(report.violations.length)throw Error('Private dependency or file in frontend artifact.');
 return {directory:standalone,entry:relative(standalone,entry),...report};
}
