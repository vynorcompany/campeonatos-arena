import 'server-only';
import {requireModuleView} from '@/lib/auth/guards';
import {arenaDatabase} from '@/lib/arena-database';
import {tournamentPreparationQuerySchema,tournamentPairsWorkspaceSchema,tournamentGroupsWorkspaceSchema} from '../contracts/tournament-preparation';

async function preparationContext(view:'pairs'|'groups',tournamentId?:string) {
 const query=tournamentPreparationQuerySchema.parse({view,...(tournamentId?{tournamentId}:{})});
 const auth=await requireModuleView(view),db=arenaDatabase(auth.arenaId);
 const activeWhere={arenaId:auth.arenaId,status:{not:'FINISHED'}} as const;
 const [activeTournaments,selected]=await Promise.all([
  db.tournament.findMany({where:activeWhere,orderBy:{createdAt:'desc'},select:{id:true,name:true}}),
  db.tournament.findFirst({where:{...activeWhere,...(query.tournamentId?{id:query.tournamentId}:{})},orderBy:{createdAt:'desc'},select:{id:true}}),
 ]);
 return {auth,db,activeTournaments,selected,activeWhere};
}

export async function resolveTournamentPairsWorkspace(tournamentId?:string) {
 const {auth,db,activeTournaments,selected,activeWhere}=await preparationContext('pairs',tournamentId);
 if(!selected)return tournamentPairsWorkspaceSchema.parse({activeTournaments,activeTournament:null});
 const tournament=await db.tournament.findFirst({
  where:{...activeWhere,id:selected.id},select:{
   id:true,_count:{select:{publicRegistrations:true}},
   entries:{where:{player:{arenaId:auth.arenaId}},orderBy:{seedPoints:'desc'},select:{id:true,playerId:true,seedPoints:true,player:{select:{name:true}}}},
   pairs:{where:{players:{every:{player:{arenaId:auth.arenaId}}}},orderBy:{totalPoints:'desc'},select:{
    id:true,name:true,totalPoints:true,group:{select:{name:true,tournamentId:true}},
    players:{orderBy:{slot:'asc'},select:{playerId:true,slot:true,player:{select:{name:true,photoUrl:true}}}},
   }},
  },
 });
 return tournamentPairsWorkspaceSchema.parse({activeTournaments,activeTournament:tournament?{
  id:tournament.id,publicRegistrationCount:tournament._count.publicRegistrations,entries:tournament.entries,
  pairs:tournament.pairs.map(pair=>({...pair,group:pair.group?.tournamentId===tournament.id?{name:pair.group.name}:null})),
 }:null});
}

export async function resolveTournamentGroupsWorkspace(tournamentId?:string) {
 const {auth,db,activeTournaments,selected,activeWhere}=await preparationContext('groups',tournamentId);
 if(!selected)return tournamentGroupsWorkspaceSchema.parse({activeTournaments,activeTournament:null});
 const ownPair={tournamentId:selected.id,players:{every:{player:{arenaId:auth.arenaId}}}};
 const tournament=await db.tournament.findFirst({where:{...activeWhere,id:selected.id},select:{
  id:true,groupCount:true,pairsPerGroup:true,registrationPhase:true,
  groups:{orderBy:{drawOrder:'asc'},select:{id:true,name:true,pairs:{where:ownPair,orderBy:{totalPoints:'desc'},select:{id:true,name:true,totalPoints:true}}}},
  matches:{where:{AND:[
   {OR:[{homePairId:null},{homePair:ownPair}]},
   {OR:[{awayPairId:null},{awayPair:ownPair}]},
   {OR:[{groupId:null},{group:{tournamentId:selected.id}}]},
  ]},orderBy:[{stage:'asc'},{roundOrder:'asc'}],select:{
   id:true,groupId:true,stage:true,homePairId:true,awayPairId:true,homeScore:true,awayScore:true,
   homePair:{select:{name:true}},awayPair:{select:{name:true}},
  }},
 }});
 return tournamentGroupsWorkspaceSchema.parse({activeTournaments,activeTournament:tournament});
}
