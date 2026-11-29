import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
// @ts-expect-error Shared artifact module.
import {prepareFrontendStandalone,inspectFrontendStandalone} from '../scripts/lib/frontend-standalone.mjs';

test('frontend artifact excludes uploads, source-only dependencies, private routes and external symlinks',()=>{
 const root=mkdtempSync(join(tmpdir(),'frontend-standalone-')),target=join(root,'.service-build/frontend-fixture'),artifact=join(target,'.next/standalone'),app=join(artifact,'.service-build/frontend-fixture');
 for(const path of [app,join(target,'.next/server'),join(target,'.next/static'),join(root,'public/uploads'),...['next','react','react-dom'].map(name=>join(artifact,'node_modules',name))])mkdirSync(path,{recursive:true});
 for(const name of ['next','react','react-dom'])writeFileSync(join(artifact,'node_modules',name,'package.json'),JSON.stringify({name,version:'1.0.0'}));
 writeFileSync(join(app,'server.js'),'native standalone fixture');
 writeFileSync(join(target,'.next/server/app-paths-manifest.json'),JSON.stringify({'/portal/page':'page.js','/api/version/route':'version.js','/api/[...path]/route':'gateway.js'}));
 writeFileSync(join(artifact,'package.json'),JSON.stringify({dependencies:{'@prisma/client':'private-build-dependency'}}));
 writeFileSync(join(root,'public/logo.svg'),'<svg/>');writeFileSync(join(root,'public/uploads/private.txt'),'private uploaded fixture');writeFileSync(join(target,'.next/static/client.js'),'public fixture');
 const result=prepareFrontendStandalone(root,target);assert.deepEqual(result.violations,[]);assert.equal(result.entry,'.service-build/frontend-fixture/server.js');assert.equal(existsSync(join(app,'public/logo.svg')),true);assert.equal(existsSync(join(app,'public/uploads')),false);assert.equal(existsSync(join(app,'.next/static/client.js')),true);
 const pkg=JSON.parse(readFileSync(join(artifact,'package.json'),'utf8'));assert.deepEqual(Object.keys(pkg.dependencies),['next','react','react-dom']);
 writeFileSync(join(artifact,'.env.local'),'SECRET=fixture');assert.ok(inspectFrontendStandalone(artifact).violations.some((v:any)=>v.kind==='private-file'));
 symlinkSync(join(root,'public/logo.svg'),join(artifact,'outside.svg'));assert.ok(inspectFrontendStandalone(artifact).violations.some((v:any)=>v.kind==='external-link'));
 writeFileSync(join(target,'.next/server/app-paths-manifest.json'),JSON.stringify({'/api/[...path]/route':'gateway.js','/api/management/private/route':'private.js'}));assert.throws(()=>prepareFrontendStandalone(root,target),/Private API/);
});
