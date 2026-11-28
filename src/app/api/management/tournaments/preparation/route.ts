import {NextRequest,NextResponse} from 'next/server';
import {requireArenaAccess} from '@/lib/backend/services/management-session';
import {canViewModule} from '@/lib/permissions';
import {tournamentPreparationQuerySchema} from '@/lib/backend/contracts/tournament-preparation';
import {resolveTournamentPairsWorkspace,resolveTournamentGroupsWorkspace} from '@/lib/backend/services/tournament-preparation';

export const dynamic='force-dynamic';
export async function GET(request:NextRequest) {
 const auth=await requireArenaAccess(),headers={'Cache-Control':'private, no-store',Vary:'Cookie'};
 const fail=(error:string,status:number)=>NextResponse.json({error},{status,headers});
 const search=request.nextUrl.searchParams;
 if([...search.keys()].some(key=>search.getAll(key).length!==1))return fail('Parâmetros inválidos.',400);
 const query=tournamentPreparationQuerySchema.safeParse(Object.fromEntries(search));
 if(!query.success)return fail('Parâmetros inválidos.',400);
 if(!canViewModule(query.data.view,auth.arenaRole,auth.systemRole,auth.viewPermissions))return fail('Sem permissão para consultar este painel.',403);
 try {
  return NextResponse.json(query.data.view==='pairs'?await resolveTournamentPairsWorkspace(query.data.tournamentId):await resolveTournamentGroupsWorkspace(query.data.tournamentId),{headers});
 } catch {return fail('Não foi possível consultar o torneio.',503);}
}
