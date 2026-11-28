import 'server-only';
import {headers} from 'next/headers';
import {backendOrigin} from '@/lib/backend/http-client';
import {managementCookieHeader} from '@/lib/backend/management-context-client';
import {payslipPreviewOutcomeSchema,type PayslipPreviewOutcome} from '@/lib/backend/contracts/payslip-preview';
export async function remotePayslipPreview(origin:string,form:FormData):Promise<PayslipPreviewOutcome> {
 const file=form.get('file');
 if([...form.keys()].some(key=>key!=='file') || form.getAll('file').length!==1 || !(file instanceof File))return {error:'Envie um holerite PDF ou TXT.'};
 if(!file.size || file.size>5*1024*1024)return {error:'Envie um holerite PDF ou TXT de até 5 MB.'};
 const body=new FormData();body.set('file',file);
 const cookie=await managementCookieHeader(),originHeader=(await headers()).get('origin');
 const response=await fetch(new URL('/api/management/finance/payslip-preview',backendOrigin(origin)),{method:'POST',headers:{Accept:'application/json',...(cookie?{cookie}:{}),...(originHeader?{origin:originHeader}:{})},body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(90_000)});
 return payslipPreviewOutcomeSchema.parse(await response.json());
}
