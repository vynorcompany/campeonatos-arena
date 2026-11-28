import {NextRequest,NextResponse} from 'next/server';
import {accountEmailIsConfigured} from '@/lib/auth/account-email';
import {accessCapabilitiesSchema} from '@/lib/backend/contracts/access-capabilities';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest) {
 const headers={'Cache-Control':'no-store'};
 if([...request.nextUrl.searchParams.keys()].length)return NextResponse.json({error:'Parâmetros inválidos.'},{status:400,headers});
 try{return NextResponse.json(accessCapabilitiesSchema.parse({emailRecovery:accountEmailIsConfigured()}),{headers});}
 catch{return NextResponse.json({error:'Não foi possível consultar a disponibilidade.'},{status:503,headers});}
}
