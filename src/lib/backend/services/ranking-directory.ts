import 'server-only';
import {requireModuleView} from '@/lib/auth/guards';
import {arenaDatabase} from '@/lib/arena-database';
import {rankingDirectorySchema} from '../contracts/ranking-directory';

export async function resolveRankingDirectory() {
 const auth=await requireModuleView('tournaments');
 const rankings=await arenaDatabase(auth.arenaId).rankingProfile.findMany({
  where:{arenaId:auth.arenaId},orderBy:{createdAt:'desc'},
  select:{id:true,name:true,type:true,model:true,isGeneral:true,feedsGeneralRanking:true,_count:{select:{tournaments:{where:{arenaId:auth.arenaId}}}}},
 });
 return rankingDirectorySchema.parse(rankings);
}
