import assert from 'node:assert/strict';
import {createAgencyPagesFixture,cleanupAgencyPagesFixture} from './backend-agency-pages-smoke.mjs';

export async function createTournamentPreparationFixture(db) {
 const f=await createAgencyPagesFixture(db),arenaId=f.arenas[0].id;
 try {
  await db.arenaMember.update({where:{userId_arenaId:{userId:f.users[1].id,arenaId}},data:{role:'STAFF',viewPermissions:['pairs','groups'],editPermissions:[]}});
  f.event=await db.tournament.create({data:{arenaId,name:'Preparação de duplas e grupos',groupCount:3,pairsPerGroup:2,registrationPhase:'CLOSED',createdAt:new Date('2035-01-01')}});
  f.other=await db.tournament.create({data:{arenaId,name:'Outro evento próprio',createdAt:new Date('2034-01-01')}});
  f.foreign=await db.tournament.create({data:{arenaId:f.arenas[1].id,name:'private-foreign-preparation',createdAt:new Date('2036-01-01')}});
  f.finished=await db.tournament.create({data:{arenaId,name:'private-finished-preparation',status:'FINISHED',createdAt:new Date('2037-01-01')}});
  f.groups=[];f.pairs=[];
  for(let groupIndex=0;groupIndex<3;groupIndex++) {
   const group=await db.tournamentGroup.create({data:{tournamentId:f.event.id,name:`Grupo ${groupIndex+1}`,drawOrder:groupIndex+1}});f.groups.push(group);
   const sides=[];
   for(let side=0;side<2;side++) {
    const number=groupIndex*2+side+1;
    const pair=await db.pair.create({data:{tournamentId:f.event.id,groupId:group.id,name:`Equipe preparação ${number}`,drawOrder:number,totalPoints:side?900:90}});f.pairs.push(pair);sides.push(pair);
    for(let slot=1;slot<=2;slot++) {
     const player=await db.player.create({data:{arenaId,name:`Atleta preparação ${number}.${slot}`,email:`private-preparation-${number}-${slot}@example.test`,phone:'5542999996000',cpf:'private-preparation-cpf',points:number*10}});
     await db.tournamentPlayer.create({data:{tournamentId:f.event.id,playerId:player.id,seedPoints:number*10}});
     await db.pairPlayer.create({data:{pairId:pair.id,playerId:player.id,slot}});
    }
   }
   await db.match.create({data:{tournamentId:f.event.id,groupId:group.id,label:`Jogo ${groupIndex+1}`,stage:'GROUP',roundOrder:groupIndex+1,homePairId:sides[0].id,awayPairId:sides[1].id,winnerPairId:sides[0].id,homeScore:6,awayScore:2,manualStatus:'FINISHED'}});
  }
  const free=await db.player.create({data:{arenaId,name:'Atleta livre preparação',points:123}});await db.tournamentPlayer.create({data:{tournamentId:f.event.id,playerId:free.id,seedPoints:123}});
  const outsider=await db.player.create({data:{arenaId:f.arenas[1].id,name:'private-foreign-preparation-athlete'}});
  await db.tournamentPlayer.create({data:{tournamentId:f.event.id,playerId:outsider.id,seedPoints:999}});
  const corruptPair=await db.pair.create({data:{tournamentId:f.event.id,groupId:f.groups[0].id,name:'private-foreign-roster',drawOrder:99,totalPoints:999,players:{create:{playerId:outsider.id,slot:1}}}});
  const foreignGroup=await db.tournamentGroup.create({data:{tournamentId:f.foreign.id,name:'private-foreign-group',drawOrder:1}});
  const foreignPair=await db.pair.create({data:{tournamentId:f.foreign.id,groupId:f.groups[0].id,name:'private-foreign-pair',drawOrder:1,totalPoints:100}});
  await db.match.createMany({data:[
   {tournamentId:f.event.id,groupId:f.groups[0].id,stage:'GROUP',roundOrder:90,label:'private-malformed-match',homePairId:foreignPair.id,awayPairId:f.pairs[0].id,homeScore:99,awayScore:1},
   {tournamentId:f.event.id,groupId:f.groups[0].id,stage:'GROUP',roundOrder:91,label:'private-malformed-roster-match',homePairId:corruptPair.id,awayPairId:f.pairs[0].id},
   {tournamentId:f.event.id,groupId:foreignGroup.id,stage:'GROUP',roundOrder:92,label:'private-malformed-group-match',homePairId:f.pairs[0].id,awayPairId:f.pairs[1].id},
  ]});
  f.publicOnly=await db.tournament.create({data:{arenaId,name:'Inscrição pública sem duplas',createdAt:new Date('2033-01-01'),categories:{create:{name:'Day Use preparação',level:1,registrationType:'INDIVIDUAL'}}},include:{categories:true}});
  await db.publicTournamentRegistration.create({data:{tournamentId:f.publicOnly.id,categoryId:f.publicOnly.categories[0].id,leadName:'private-public-registrant',leadPhone:'5542999996200',leadCpf:'',partnerName:'',partnerPhone:'',partnerCpf:'',registrationOrder:1,amountCents:7500}});
  return f;
 }catch(error){await cleanupTournamentPreparationFixture(db,f);throw error;}
}
export async function cleanupTournamentPreparationFixture(db,f) {
 await db.publicTournamentRegistration.deleteMany({where:{tournament:{arenaId:{in:f.arenas.map(a=>a.id)}}}});
 await cleanupAgencyPagesFixture(db,f);
}
export async function assertTournamentPreparationSmoke(db,origin,frontendOrigin='http://127.0.0.1:3014') {
 const f=await createTournamentPreparationFixture(db),arenaId=f.arenas[0].id;
 const get=(query,cookie=f.viewer.cookie)=>fetch(`${origin}/api/management/tournaments/preparation?${query}`,{headers:cookie?{cookie}:{},redirect:'manual'});
 const read=async(query)=>{const r=await get(query);assert.equal(r.status,200,await r.clone().text());assert.equal(r.headers.get('cache-control'),'private, no-store');const text=await r.text();assert.doesNotMatch(text,/private-/);assert.doesNotMatch(text,/"(?:passwordHash|encryptedToken|phone|cpf|email|createdAt)"\s*:/);return JSON.parse(text);};
 const snapshot=async()=>JSON.stringify(await db.tournament.findMany({where:{arenaId:{in:f.arenas.map(a=>a.id)}},orderBy:{id:'asc'},include:{
  entries:{orderBy:{id:'asc'}},pairs:{orderBy:{id:'asc'},include:{players:{orderBy:{id:'asc'}}}},
  groups:{orderBy:{id:'asc'}},matches:{orderBy:{id:'asc'}},publicRegistrations:{orderBy:{id:'asc'}},
 }}));
 try {
  const before=await snapshot();
  for(const view of ['pairs','groups'])assert.equal((await get(`view=${view}`,'')).status,307);
  const member={userId_arenaId:{userId:f.users[1].id,arenaId}};
  for(const view of ['pairs','groups']) {
   await db.arenaMember.update({where:member,data:{viewPermissions:[view]}});
   assert.equal((await get(`view=${view}`)).status,200);assert.equal((await get(`view=${view==='pairs'?'groups':'pairs'}`)).status,403);
  }
  await db.arenaMember.update({where:member,data:{viewPermissions:['pairs','groups']}});
  for(const query of ['view=pairs&arenaId=forged','view=pairs&view=groups','view=groups&tournamentId=a&tournamentId=b','view=groups&playerId=forged'])assert.equal((await get(query)).status,400);
  const pairs=await read(`view=pairs&tournamentId=${f.event.id}`),groups=await read(`view=groups&tournamentId=${f.event.id}`);
  assert.equal(pairs.activeTournament.entries.length,13);assert.equal(pairs.activeTournament.pairs.length,6);assert.equal(pairs.activeTournament.publicRegistrationCount,0);
  assert.equal(pairs.activeTournament.entries[0].seedPoints,123);assert.equal(pairs.activeTournament.pairs[0].totalPoints,900);
  assert.ok(pairs.activeTournament.pairs.every(pair=>pair.players.length===2));
  assert.equal(groups.activeTournament.groups.length,3);assert.ok(groups.activeTournament.groups.every(group=>group.pairs.length===2));assert.equal(groups.activeTournament.matches.length,3);assert.ok(groups.activeTournament.matches.every(match=>match.homeScore===6 && match.awayScore===2));
  const foreignGroup=await db.tournamentGroup.findFirstOrThrow({where:{tournamentId:f.foreign.id}});
  await db.pair.update({where:{id:f.pairs[5].id},data:{groupId:foreignGroup.id}});
  try {
   const inconsistent=await read(`view=pairs&tournamentId=${f.event.id}`);
   assert.equal(inconsistent.activeTournament.pairs.find(pair=>pair.id===f.pairs[5].id).group,null);
  } finally {await db.pair.update({where:{id:f.pairs[5].id},data:{groupId:f.groups[2].id}});}
  assert.equal((await read('view=pairs')).activeTournament.id,f.event.id);
  for(const id of [f.foreign.id,f.finished.id,'nonexistent-event'])for(const view of ['pairs','groups'])assert.equal((await read(`view=${view}&tournamentId=${id}`)).activeTournament,null);
  assert.equal((await read(`view=pairs&tournamentId=${f.publicOnly.id}`)).activeTournament.publicRegistrationCount,1);
  for(const path of ['/duplas','/grupos']) {
   const response=await fetch(`${frontendOrigin}${path}?tournamentId=${f.event.id}`,{headers:{cookie:f.viewer.cookie},redirect:'manual'});assert.equal(response.status,200,await response.clone().text());const html=await response.text();assert.ok(html.includes(path==='/duplas'?'Atleta livre preparação':'Equipe preparação 1'));assert.doesNotMatch(html,/private-|private-preparation-cpf/);
  }
  assert.equal(await snapshot(),before);assert.equal(await db.financialEntry.count({where:{arenaId}}),0);
  console.log('Tournament preparation HTTP/SSR: exact pair/group view permissions, strict selection, current/default/finished and foreign scopes, malformed roster/group/match exclusion, minimal personal-data-free projections, three groups, scores, seeding, public-registration count and immutable source data passed.');
 }finally{await cleanupTournamentPreparationFixture(db,f);}
}
