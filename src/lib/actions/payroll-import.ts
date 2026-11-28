"use server";
import {requiredBackendOrigin} from '@/lib/backend/required-origin';
import {remotePayslipPreview} from '@/lib/backend/payslip-preview-client';
export async function previewPayslipAction(form: FormData) {
 return remotePayslipPreview(requiredBackendOrigin(),form);
}
