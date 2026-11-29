import {cpSync,chmodSync,existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join,relative} from 'node:path';

/** Generate an SSR route tree with HTTP gateways, excluding every private API handler. */
export function prepareFrontendBuild(root) {
 const directory=join(root,'.service-build');mkdirSync(directory,{recursive:true});
 const target=mkdtempSync(join(directory,'frontend-'));chmodSync(target,0o755);
 const app=join(root,'src/app');
 cpSync(app,join(target,'src/app'),{recursive:true,filter:source=>source!==join(app,'api')});
 const gateway=join(target,'src/app/api/[...path]');mkdirSync(gateway,{recursive:true});
 writeFileSync(join(gateway,'route.ts'),`export const dynamic='force-dynamic';\nexport const runtime='nodejs';\nexport {forwardBackendApi as GET,forwardBackendApi as HEAD,forwardBackendApi as POST,forwardBackendApi as PUT,forwardBackendApi as PATCH,forwardBackendApi as DELETE,forwardBackendApi as OPTIONS} from '@/lib/backend/api-gateway';\n`);
 // Public frontend release metadata must describe this service, not the independent backend.
 const versionSource=join(app,'api/version/route.ts');
 if(existsSync(versionSource)){const path=join(target,'src/app/api/version');mkdirSync(path,{recursive:true});cpSync(versionSource,join(path,'route.ts'));}
 // Preserve the existing polling endpoint's JSON authentication semantics.
 for(const area of ['availability','version']) {
  const source=join(app,`api/agenda/${area}/route.ts`);
  if(existsSync(source)){const path=join(target,`src/app/api/agenda/${area}`);mkdirSync(path,{recursive:true});cpSync(source,join(path,'route.ts'));}
 }
 for(const name of ['middleware.ts','instrumentation.ts','instrumentation-client.ts']) {
  const source=join(root,'src',name);if(existsSync(source))cpSync(source,join(target,'src',name));
 }
 const config=JSON.parse(readFileSync(join(root,'tsconfig.json'),'utf8'));
 config.compilerOptions.paths={'@/*':[relative(target,join(root,'src/*'))]};
 config.compilerOptions.incremental=false;
 config.include=['next-env.d.ts','src/**/*.ts','src/**/*.tsx','.next/types/**/*.ts',relative(target,join(root,'src/**/*.d.ts'))];
 config.exclude=['node_modules'];
 writeFileSync(join(target,'tsconfig.json'),JSON.stringify(config,null,2));
 writeFileSync(join(target,'package.json'),JSON.stringify({name:'vx4-frontend',private:true,version:'0.1.0'}));
 writeFileSync(join(target,'next.config.mjs'),`import base from '../../next.config.mjs';\nexport default {...base,serverExternalPackages:[],outputFileTracingRoot:${JSON.stringify(root)},experimental:{...base.experimental,externalDir:true}};\n`);
 return target;
}
