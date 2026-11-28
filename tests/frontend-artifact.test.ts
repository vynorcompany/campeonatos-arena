import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,existsSync,symlinkSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
// @ts-expect-error Deployment module.
import {recordFrontendBuild,readFrontendBuild} from '../scripts/lib/frontend-artifact.mjs';

test('frontend build descriptor rejects unfinished and escaped artifacts',()=>{
 const root=mkdtempSync(join(tmpdir(),'vx4-front-descriptor-')),target=join(root,'.service-build/frontend-fixture');mkdirSync(target,{recursive:true});
 assert.throws(()=>recordFrontendBuild(root,target),/runtime artifact missing/);assert.equal(existsSync(join(root,'.service-build/frontend.json')),false);
 mkdirSync(join(target,'.next/standalone/runtime'),{recursive:true});writeFileSync(join(target,'.next/standalone/runtime/frontend-native-entry.mjs'),'fixture');recordFrontendBuild(root,target);assert.equal(readFrontendBuild(root),target);
 writeFileSync(join(root,'.service-build/frontend.json'),JSON.stringify({version:1,directory:'../../outside'}));assert.throws(()=>readFrontendBuild(root),/Invalid frontend build manifest/);
 const outside=mkdtempSync(join(tmpdir(),'vx4-front-outside-'));symlinkSync(outside,join(root,'.service-build/frontend-link'));writeFileSync(join(root,'.service-build/frontend.json'),JSON.stringify({version:1,directory:'.service-build/frontend-link'}));assert.throws(()=>readFrontendBuild(root),/escaped/);
});
