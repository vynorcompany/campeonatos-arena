import assert from 'node:assert/strict';
import {createAgencyPagesFixture,cleanupAgencyPagesFixture} from './backend-agency-pages-smoke.mjs';

export async function assertPaymentReviewSmoke(db,origin,requestOrigin='http://127.0.0.1:3014') {
 const fixture=await createAgencyPagesFixture(db),arenaId=fixture.arenas[0].id;
 const write=(operation,payload,cookie=fixture.viewer.cookie,originHeader=requestOrigin)=>fetch(`${origin}/api/management/payment-reviews/${operation}`,{
  method:'POST',redirect:'manual',headers:{...(cookie?{cookie}:{}),origin:originHeader,'content-type':'application/json'},body:JSON.stringify(payload),
 });
 const payload=operation=>({recordId:'nonexistent-review-record',confirmed:true,...(operation==='entry'?{paymentId:'nonexistent-provider-payment'}:{})});
 try {
  const member={userId_arenaId:{userId:fixture.users[1].id,arenaId}};
  for(const permission of ['finance:receivable:create','finance:receivable:settle','tournaments:manage']) {
   await db.arenaMember.update({where:member,data:{role:'STAFF',viewPermissions:['finance','tournaments'],editPermissions:[permission]}});
   for(const operation of ['checkout','entry','registration']) {
    const body=payload(operation);
    assert.equal((await write(operation,body,'')).status,307);
    const response=await write(operation,body);
    const authorized=permission===(operation==='registration'?'tournaments:manage':'finance:receivable:settle');
    assert.equal(response.status,authorized?200:403,`${permission}:${operation}`);
    assert.equal(response.headers.get('cache-control'),'private, no-store');
    const text=await response.text();assert.doesNotMatch(text,/passwordHash|encryptedSecrets|PrismaClient|postgresql:/);
    if(authorized) {
     const result=JSON.parse(text);assert.equal(result.result.ok,false);assert.match(result.result.error,/não encontrad/);assert.deepEqual(result.paths,[]);
     const unconfirmed=await write(operation,{...body,confirmed:false});assert.equal(unconfirmed.status,200);assert.equal((await unconfirmed.json()).result.ok,false);
     assert.equal((await write(operation,{...body,arenaId:fixture.arenas[1].id})).status,400);
     assert.equal((await write(operation,body,fixture.viewer.cookie,'https://foreign.invalid')).status,403);
    }
   }
  }
  assert.equal((await write('unknown',{})).status,404);
  assert.equal(await db.financialEntry.count({where:{arenaId:{in:fixture.arenas.map(arena=>arena.id)}}}),0);
  console.log('Payment review HTTP: session, distinct settlement/tournament permissions, Origin, strict tenant-free payload, missing records and unconfirmed refusals, private minimal responses and unchanged finance passed. Provider success remains covered by separate domain/database characterization.');
 } finally {await cleanupAgencyPagesFixture(db,fixture);}
}
