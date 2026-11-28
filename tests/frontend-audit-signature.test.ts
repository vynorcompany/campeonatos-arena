import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {generateKeyPairSync} from 'node:crypto';
const {createAuditSigner,createAuditVerifier}=createRequire(import.meta.url)('../scripts/lib/frontend-audit-signature.cjs');
const key=()=>{const pair=generateKeyPairSync('ed25519');return{privateKey:pair.privateKey.export({format:'der',type:'pkcs8'}).toString('base64'),publicKey:pair.publicKey.export({format:'der',type:'spki'}).toString('base64')};};

test('audit signatures bind exact bytes, session cookies, issuer and timestamp without sharing the signing key with the backend',()=>{
 const pair=key(),rogue=key(),body=Buffer.from('{"requestId":"fixture","stage":"REQUESTED","path":"/portal"}'),cookie='session=fixture',now=1_800_000_000_000;
 const signer=createAuditSigner('current',pair.privateKey),verifier=createAuditVerifier(JSON.stringify({current:pair.publicKey}));
 const headers=new Headers({cookie,authorization:"Bearer fixture",'x-cron-secret':"job-fixture"});
 for(const [name,value] of Object.entries(signer(body,headers,now)))headers.set(name,value as string);
 assert.equal(verifier(body,headers,now),'current');
 assert.equal(verifier(Buffer.from(body.toString().replace('/portal','/financeiro')),headers,now),null);
 for(const name of ['cookie','authorization','x-cron-secret']){const changed=new Headers(headers);changed.set(name,'another-identity');assert.equal(verifier(body,changed,now),null);}
 assert.equal(verifier(body,headers,now+60_001),null);assert.equal(verifier(body,headers,now-60_001),null);
 assert.equal(verifier(body,new Headers({...Object.fromEntries(headers),...createAuditSigner('current',rogue.privateKey)(body,headers,now)}),now),null);
 const changed=new Headers(headers);changed.set('x-vx4-audit-key-id','unknown');assert.equal(verifier(body,changed,now),null);
 for(const value of ['', 'NaN', '-1', '1e12']){const invalid=new Headers(headers);invalid.set('x-vx4-audit-timestamp',value);assert.equal(verifier(body,invalid,now),null);}
 assert.equal(JSON.stringify(Object.fromEntries(headers)).includes(pair.privateKey),false);
});
test('audit keys rotate explicitly and malformed or unsupported key configuration fails closed',()=>{
 const old=key(),current=key(),now=Date.now(),body=Buffer.from('fixture');
 const verifier=createAuditVerifier(JSON.stringify({old:old.publicKey,current:current.publicKey}));
 for(const [id,pair] of Object.entries({old,current}))assert.equal(verifier(body,new Headers(createAuditSigner(id,pair.privateKey)(body,new Headers(),now)),now),id);
 const retired=createAuditVerifier(JSON.stringify({current:current.publicKey}));assert.equal(retired(body,new Headers(createAuditSigner('old',old.privateKey)(body,new Headers(),now)),now),null);
 for(const config of ['{}','[]','null','not JSON',JSON.stringify({current:'invalid-key'})])assert.throws(()=>createAuditVerifier(config),/Invalid audit/);
 assert.throws(()=>createAuditSigner('bad\nkey',current.privateKey),/Invalid audit/);
 assert.throws(()=>createAuditSigner(undefined,current.privateKey),/Invalid audit/);
 assert.throws(()=>createAuditSigner('current','invalid-private-key'),/Invalid audit/);
});
