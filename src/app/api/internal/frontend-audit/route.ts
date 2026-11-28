import {NextRequest,NextResponse} from 'next/server';
import {frontendAuditInputSchema} from '@/lib/backend/contracts/frontend-audit';
import {readBoundedBytes,RequestBodyTooLargeError} from '@/lib/http/json-body';
import {productionAuditDatabases,createFrontendAuditRecorder,FrontendAuditConflict,createAuditVerifier} from '@/lib/backend/services/frontend-audit';
export const dynamic='force-dynamic';
let configuration:string|undefined,verify:any;
export async function POST(request:NextRequest) {
 const headers={'Cache-Control':'private, no-store'},fail=(error:string,status:number)=>NextResponse.json({error},{status,headers});
 if(!request.headers.get('x-vx4-audit-signature'))return fail('Solicitação não autorizada.',403);
 if([...request.nextUrl.searchParams].length)return fail('Parâmetros inválidos.',400);
 try {const current=process.env.VX4_FRONTEND_AUDIT_PUBLIC_KEYS;if(!current)return fail('Auditoria indisponível.',503);if(current!==configuration){verify=createAuditVerifier(current);configuration=current;}}
 catch{return fail('Auditoria indisponível.',503);}
 let bytes:Uint8Array;
 try{bytes=await readBoundedBytes(request,64*1024);}catch(error){return fail('Metadados inválidos.',error instanceof RequestBodyTooLargeError?413:400);}
 const keyId=verify(bytes,request.headers);if(!keyId)return fail('Solicitação não autorizada.',403);
 let input;
 try{input=frontendAuditInputSchema.parse(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));}catch{return fail('Metadados inválidos.',400);}
 try {await createFrontendAuditRecorder(productionAuditDatabases())(input,keyId,request.headers);return NextResponse.json({recorded:true,requestId:input.requestId},{headers});}
 catch(error){return fail('Não foi possível registrar a solicitação.',error instanceof FrontendAuditConflict?409:503);}
}
