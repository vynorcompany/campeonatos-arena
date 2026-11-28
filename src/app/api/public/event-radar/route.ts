import {NextRequest,NextResponse} from 'next/server';
import {resolveEventRadar} from '@/lib/backend/services/event-radar';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest) {
 const headers={'Cache-Control':'no-store'};
 if([...request.nextUrl.searchParams.keys()].length)return NextResponse.json({error:'Parâmetros inválidos.'},{status:400,headers});
 try{return NextResponse.json(await resolveEventRadar(),{headers});}
 catch{return NextResponse.json({error:'Não foi possível consultar os eventos.'},{status:503,headers});}
}
