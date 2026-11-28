import {NextRequest,NextResponse} from 'next/server';
import {requireArenaAccess} from '@/lib/backend/services/management-session';
import {canViewModule} from '@/lib/permissions';
import {resolveRankingDirectory} from '@/lib/backend/services/ranking-directory';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest) {
 const auth=await requireArenaAccess(),headers={'Cache-Control':'private, no-store',Vary:'Cookie'};
 if(!canViewModule('tournaments',auth.arenaRole,auth.systemRole,auth.viewPermissions))return NextResponse.json({error:'Sem permissão para consultar rankings.'},{status:403,headers});
 if([...request.nextUrl.searchParams.keys()].length)return NextResponse.json({error:'Parâmetros inválidos.'},{status:400,headers});
 try{return NextResponse.json(await resolveRankingDirectory(),{headers});}
 catch{return NextResponse.json({error:'Não foi possível consultar os rankings.'},{status:503,headers});}
}
