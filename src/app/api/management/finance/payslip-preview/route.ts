import {NextRequest,NextResponse} from 'next/server';
import {requireArenaAccess} from '@/lib/backend/services/management-session';
import {canPerformPermission} from '@/lib/permissions';
import {allowedFrontendOrigin} from '@/lib/backend/origin-policy';
import {readBoundedMultipart} from '@/lib/http/multipart-body';
import {RequestBodyTooLargeError} from '@/lib/http/json-body';
import {previewPayslipAction} from '@/lib/backend/services/payslip-preview';
import {payslipPreviewOutcomeSchema} from '@/lib/backend/contracts/payslip-preview';
export const dynamic='force-dynamic';
export async function POST(request:NextRequest) {
 const headers={'Cache-Control':'private, no-store',Vary:'Cookie'},fail=(error:string,status:number)=>NextResponse.json({error},{status,headers});
 if(!allowedFrontendOrigin(request.headers.get('origin'),process.env.VX4_FRONTEND_ORIGINS))return fail('Origem não autorizada.',403);
 const auth=await requireArenaAccess();
 if(!canPerformPermission('finance:payable:create',auth.arenaRole,auth.systemRole,auth.editPermissions))return fail('Sem permissão para importar folha.',403);
 if([...request.nextUrl.searchParams].length)return fail('Parâmetros inválidos.',400);
 let form:FormData;
 try{form=await readBoundedMultipart(request,5*1024*1024+65536);}
 catch(error){return fail('Envie um holerite PDF ou TXT de até 5 MB.',error instanceof RequestBodyTooLargeError?413:400);}
 const file=form.get('file');
 if([...form.keys()].some(key=>key!=='file') || form.getAll('file').length!==1 || !(file instanceof File))return fail('Envie apenas um holerite PDF ou TXT.',400);
 if(!file.size || file.size>5*1024*1024)return fail('Envie um holerite PDF ou TXT de até 5 MB.',413);
 try{return NextResponse.json(payslipPreviewOutcomeSchema.parse(await previewPayslipAction(form)),{headers});}
 catch{return fail('Não foi possível ler o holerite. Confira o arquivo antes de tentar novamente.',503);}
}
