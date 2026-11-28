import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createAgencyPagesFixture,cleanupAgencyPagesFixture} from './backend-agency-pages-smoke.mjs';
import {payslipPdf} from './payslip-fixture.mjs';

export async function assertPrivateSurfacesSmoke(db,origin,frontendOrigin,volumeRoot) {
 const f=await createAgencyPagesFixture(db),arenaId=f.arenas[0].id;
 try {
  await db.arenaMember.update({where:{userId_arenaId:{userId:f.users[1].id,arenaId}},data:{role:'STAFF',viewPermissions:['tournaments'],editPermissions:[]}});
  const ranking=await db.rankingProfile.create({data:{arenaId,name:'Ranking HTTP mínimo',description:'private-ranking-description'}});
  await db.rankingProfile.create({data:{arenaId:f.arenas[1].id,name:'private-foreign-ranking'}});
  await db.tournament.create({data:{arenaId,name:'Contagem própria',rankingId:ranking.id}});
  await assert.rejects(db.tournament.create({data:{arenaId:f.arenas[1].id,name:'private-malformed-ranking',rankingId:ranking.id}}),error=>error.code==='P2003');
  const read=()=>fetch(origin+'/api/management/tournaments/ranking-directory',{headers:{cookie:f.viewer.cookie},redirect:'manual'});
  const response=await read();assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');
  const rows=await response.json();assert.deepEqual(rows,[{id:ranking.id,name:ranking.name,type:'PAIR',model:'KNOCKOUT',isGeneral:false,feedsGeneralRanking:false,_count:{tournaments:1}}]);
  await db.arenaMember.update({where:{userId_arenaId:{userId:f.users[1].id,arenaId}},data:{role:'STAFF',viewPermissions:[],editPermissions:[]}});
  assert.equal((await read()).status,403);
  const slip='Nome: Funcionario Exemplo\nCompetencia: 11/2026\nSalario Base 2.000,00\nTotal de Proventos 2.450,00\nTotal de Descontos 350,00\nValor Liquido 2.100,00';
  const preview=(file,extra=false)=>{const form=new FormData();form.set('file',file);if(extra)form.set('arenaId','foreign');return fetch(origin+'/api/management/finance/payslip-preview',{method:'POST',headers:{cookie:f.viewer.cookie,origin:frontendOrigin},body:form,redirect:'manual'});};
  assert.equal((await preview(new File([slip],'holerite.txt'))).status,403);
  await db.arenaMember.update({where:{userId_arenaId:{userId:f.users[1].id,arenaId}},data:{editPermissions:['finance:payable:create']}});
  for(const file of [new File([slip],'holerite.txt',{type:'text/plain'}),new File([payslipPdf(slip)],'holerite.pdf',{type:'application/pdf'})]) {
   const response=await preview(file);assert.equal(response.status,200,await response.clone().text());assert.equal(response.headers.get('cache-control'),'private, no-store');const result=await response.json();assert.equal(result.draft.netCents,210000);assert.equal(result.draft.amounts.fixedSalaryCents,200000);assert.equal(result.draft.amounts.discountCents,35000);
  }
  assert.equal((await preview(new File([slip],'holerite.txt'),true)).status,400);
  assert.equal(await db.financialEntry.count({where:{arenaId}}),0,'Preview must not create a payable');
  const published=await db.tournament.create({data:{arenaId,name:'Radar publicado HTTP',showInEventRadar:true,registrationPhase:'LIVE'}});
  const hidden=await db.tournament.create({data:{arenaId,name:'private-hidden-radar',showInEventRadar:false,registrationPhase:'LIVE'}});
  const radarResponse=await fetch(origin+'/api/public/event-radar');assert.equal(radarResponse.status,200);
  const radar=await radarResponse.json();assert.ok(radar.some(row=>row.id===published.id));assert.equal(radar.some(row=>row.id===hidden.id),false);
  await db.arena.update({where:{id:arenaId},data:{archivedAt:new Date()}});
  const archived=await (await fetch(origin+'/api/public/event-radar')).json();assert.equal(archived.some(row=>row.id===published.id),false);
  const capability=await fetch(origin+'/api/public/access-capabilities');assert.equal(capability.status,200);
  const availability=await capability.json();assert.deepEqual(Object.keys(availability),['emailRecovery']);assert.equal(typeof availability.emailRecovery,'boolean');
  for(const path of ['/api/public/event-radar','/api/public/access-capabilities'])assert.equal((await fetch(origin+path+'?arenaId=forged')).status,400);
  const file=randomUUID()+'.svg',content='<svg xmlns="http://www.w3.org/2000/svg"><title>HTTP fixture</title></svg>';
  writeFileSync(join(volumeRoot,file),content);
  for(const url of [origin+'/api/media/uploads/'+file,frontendOrigin+'/media/uploads/'+file]) {
   const media=await fetch(url,{headers:{cookie:'untrusted=fixture'}});
   assert.equal(media.status,200);assert.equal(await media.text(),content);assert.match(media.headers.get('content-security-policy'),/(?:^|;\s*)sandbox(?:;|$)/);assert.equal(media.headers.get('x-content-type-options'),'nosniff');assert.match(media.headers.get('cache-control'),/immutable/);assert.equal(media.headers.get('set-cookie'),null);
  }
  assert.equal((await fetch(frontendOrigin+'/media/uploads/missing-'+file)).status,404);
  assert.equal(await db.financialEntry.count({where:{arenaId}}),0);
  console.log('Private surfaces HTTP: scoped minimal ranking counts and permissions, authenticated real PDF/TXT payslip preview without creating payables, published-only radar, boolean recovery capability and frontend upload streaming passed.');
 }finally{await cleanupAgencyPagesFixture(db,f);}
}
